import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { createNotification } from "@/lib/notifications/service";
import {
  CommissionStatus,
  DeliveryStatus,
  InventoryMovementType,
  NotificationCategory,
  OrderStatus,
  PaymentStatus,
} from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_ORDERS);
  if (!auth.ok) return auth.response;

  const q = req.nextUrl.searchParams.get("q")?.trim();
  const status = req.nextUrl.searchParams.get("status") as OrderStatus | null;

  const orders = await prisma.order.findMany({
    where: {
      ...(status ? { orderStatus: status } : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q, mode: "insensitive" } },
              { customer: { user: { name: { contains: q, mode: "insensitive" } } } },
              { customer: { user: { email: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    orderBy: { placedAt: "desc" },
    take: 100,
    include: {
      customer: { select: { id: true, user: { select: { id: true, name: true, email: true, phone: true } } } },
      payments: true,
      sellerOrders: {
        include: {
          farm: { select: { id: true, name: true, slug: true, district: true, hubName: true } },
          items: true,
          delivery: true,
        },
      },
    },
  });

  return NextResponse.json({ orders });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_ORDERS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      orderId?: string;
      sellerOrderId?: string;
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      reason?: string;
    };

    if (!body.orderId && !body.sellerOrderId) {
      return NextResponse.json({ error: "orderId or sellerOrderId required" }, { status: 400 });
    }

    if (body.paymentStatus && body.orderId) {
      const payAuth = await requireAdminPermission(PERMISSIONS.MANAGE_PAYMENTS);
      if (!payAuth.ok) return payAuth.response;

      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: body.orderId },
          data: { paymentStatus: body.paymentStatus },
        });
        await tx.payment.updateMany({
          where: { orderId: body.orderId },
          data: {
            status: body.paymentStatus!,
            paidAt: body.paymentStatus === PaymentStatus.PAID ? new Date() : undefined,
          },
        });
      });

      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: `PAYMENT_STATUS_${body.paymentStatus}`,
        entityType: "Order",
        entityId: body.orderId,
        metadata: { reason: body.reason },
        req,
      });

      return NextResponse.json({ message: "Payment status updated" });
    }

    if (body.status && body.orderId) {
      const order = await prisma.order.findUnique({
        where: { id: body.orderId },
        include: {
          customer: true,
          sellerOrders: {
            include: {
              items: { include: { product: { include: { inventory: true } } } },
              commission: true,
              delivery: true,
            },
          },
        },
      });
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: { orderStatus: body.status! },
        });

        for (const so of order.sellerOrders) {
          if (so.fulfillmentStatus === OrderStatus.DELIVERED && body.status === OrderStatus.CANCELLED) {
            continue;
          }
          await tx.sellerOrder.update({
            where: { id: so.id },
            data: {
              fulfillmentStatus: body.status!,
              cancelledAt: body.status === OrderStatus.CANCELLED ? new Date() : undefined,
              rejectionReason: body.status === OrderStatus.CANCELLED ? body.reason : undefined,
            },
          });

          if (body.status === OrderStatus.CANCELLED && so.fulfillmentStatus !== OrderStatus.CANCELLED) {
            for (const item of so.items) {
              if (item.variantId) {
                await tx.productVariant.update({
                  where: { id: item.variantId },
                  data: { stockQty: { increment: item.quantity } },
                });
              }
              if (item.product.inventory) {
                await tx.inventory.update({
                  where: { id: item.product.inventory.id },
                  data: { stockQuantity: { increment: item.quantity } },
                });
                await tx.inventoryMovement.create({
                  data: {
                    inventoryId: item.product.inventory.id,
                    type: InventoryMovementType.ORDER_RELEASE,
                    quantityDelta: item.quantity,
                    previousQty: item.product.inventory.stockQuantity,
                    newQty: item.product.inventory.stockQuantity + item.quantity,
                    reason: `Admin cancelled order ${order.orderNumber}`,
                    actorId: auth.user.id,
                  },
                });
              }
            }

            if (so.commission && so.commission.status === CommissionStatus.PENDING) {
              await tx.commission.update({
                where: { id: so.commission.id },
                data: { status: CommissionStatus.REVERSED },
              });
              await tx.farmer.update({
                where: { id: so.farmerId },
                data: { pendingBalance: { decrement: so.farmerNetAmount } },
              });
            }

            if (so.delivery) {
              await tx.delivery.update({
                where: { id: so.delivery.id },
                data: { status: DeliveryStatus.FAILED },
              });
            }
          }
        }
      });

      await createNotification({
        userId: order.customer.userId,
        category: NotificationCategory.ORDER,
        title: `Order #${order.orderNumber} Updated`,
        message: `Order status changed to ${body.status.replace(/_/g, " ")}.`,
        linkUrl: `/orders/${order.orderNumber}`,
      });

      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: `ADMIN_ORDER_${body.status}`,
        entityType: "Order",
        entityId: order.id,
        metadata: { orderNumber: order.orderNumber, reason: body.reason },
        req,
      });

      return NextResponse.json({ message: "Order updated" });
    }

    return NextResponse.json({ error: "No valid update fields specified" }, { status: 400 });
  } catch (err) {
    console.error("Admin order PATCH error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
