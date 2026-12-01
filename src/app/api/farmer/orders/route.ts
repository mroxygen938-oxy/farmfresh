import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { createNotification } from "@/lib/notifications/service";
import {
  CommissionStatus,
  DeliveryStatus,
  InventoryMovementType,
  NotificationCategory,
  OrderStatus,
} from "@prisma/client";

const ALLOWED_FARMER_TRANSITIONS: Record<string, OrderStatus[]> = {
  ORDER_PLACED: [OrderStatus.ORDER_CONFIRMED, OrderStatus.CANCELLED],
  ORDER_CONFIRMED: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  PREPARING: [OrderStatus.PACKED],
  PACKED: [OrderStatus.READY_FOR_DELIVERY],
  READY_FOR_DELIVERY: [OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY],
};

export async function GET() {
  const user = await getSessionUser();
  if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const farmer = await prisma.farmer.findUnique({ where: { userId: user.id } });
  if (!farmer) return NextResponse.json({ error: "Farmer not found" }, { status: 404 });

  const orders = await prisma.sellerOrder.findMany({
    where: { farmerId: farmer.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      delivery: true,
      order: {
        select: {
          orderNumber: true,
          placedAt: true,
          paymentMethod: true,
          deliveryInstructions: true,
          customer: { select: { user: { select: { name: true } } } },
          shippingAddressSnapshot: true,
        },
      },
    },
  });

  return NextResponse.json({ orders });
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const farmer = await prisma.farmer.findUnique({ where: { userId: user.id } });
    if (!farmer) return NextResponse.json({ error: "Farmer not found" }, { status: 404 });

    const { sellerOrderId, status, rejectionReason } = (await req.json()) as {
      sellerOrderId?: string;
      status?: OrderStatus;
      rejectionReason?: string;
    };

    if (!sellerOrderId || !status) {
      return NextResponse.json({ error: "sellerOrderId and status are required" }, { status: 400 });
    }

    const sellerOrder = await prisma.sellerOrder.findFirst({
      where: { id: sellerOrderId, farmerId: farmer.id },
      include: {
        order: { include: { customer: true } },
        items: { include: { product: { include: { inventory: true } } } },
        delivery: true,
        commission: true,
      },
    });

    if (!sellerOrder) {
      return NextResponse.json({ error: "Seller order not found" }, { status: 404 });
    }

    const allowed = ALLOWED_FARMER_TRANSITIONS[sellerOrder.fulfillmentStatus] ?? [];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status transition from ${sellerOrder.fulfillmentStatus} to ${status}` },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.sellerOrder.update({
        where: { id: sellerOrder.id },
        data: {
          fulfillmentStatus: status,
          rejectionReason: status === OrderStatus.CANCELLED ? rejectionReason || "Rejected by farm" : undefined,
          confirmedAt: status === OrderStatus.ORDER_CONFIRMED ? new Date() : undefined,
          packedAt: status === OrderStatus.PACKED ? new Date() : undefined,
          cancelledAt: status === OrderStatus.CANCELLED ? new Date() : undefined,
        },
      });

      if (sellerOrder.delivery) {
        const delStatusMap: Partial<Record<OrderStatus, DeliveryStatus>> = {
          READY_FOR_DELIVERY: DeliveryStatus.ASSIGNED,
          SHIPPED: DeliveryStatus.IN_TRANSIT,
          OUT_FOR_DELIVERY: DeliveryStatus.OUT_FOR_DELIVERY,
          CANCELLED: DeliveryStatus.FAILED,
        };
        const nextDelStatus = delStatusMap[status];
        if (nextDelStatus) {
          await tx.delivery.update({
            where: { id: sellerOrder.delivery.id },
            data: { status: nextDelStatus },
          });
          await tx.deliveryTracking.create({
            data: {
              deliveryId: sellerOrder.delivery.id,
              status: nextDelStatus,
              title: `Farm Status: ${status.replace(/_/g, " ")}`,
              description: rejectionReason || `Updated by grower`,
            },
          });
        }
      }

      // Restore inventory & reverse pending commission if farmer rejects order
      if (status === OrderStatus.CANCELLED) {
        for (const item of sellerOrder.items) {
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
                reason: `Farmer rejected suborder ${sellerOrder.subOrderNumber}`,
                actorId: user.id,
              },
            });
          }
        }
        if (sellerOrder.commission && sellerOrder.commission.status === CommissionStatus.PENDING) {
          await tx.commission.update({
            where: { id: sellerOrder.commission.id },
            data: { status: CommissionStatus.REVERSED },
          });
          await tx.farmer.update({
            where: { id: farmer.id },
            data: { pendingBalance: { decrement: sellerOrder.farmerNetAmount } },
          });
        }
      }

      // Update parent order aggregate status
      const siblings = await tx.sellerOrder.findMany({ where: { orderId: sellerOrder.orderId } });
      if (siblings.every((s) => s.fulfillmentStatus === OrderStatus.CANCELLED)) {
        await tx.order.update({ where: { id: sellerOrder.orderId }, data: { orderStatus: OrderStatus.CANCELLED } });
      } else {
        await tx.order.update({ where: { id: sellerOrder.orderId }, data: { orderStatus: status } });
      }
    });

    await createNotification({
      userId: sellerOrder.order.customer.userId,
      category: NotificationCategory.ORDER,
      title: `Order #${sellerOrder.order.orderNumber} Update`,
      message: `Suborder ${sellerOrder.subOrderNumber} is now ${status.replace(/_/g, " ").toLowerCase()}.`,
      linkUrl: `/orders/${sellerOrder.order.orderNumber}`,
    });

    return NextResponse.json({ message: "Order status updated" });
  } catch (err) {
    console.error("Farmer order update error:", err);
    return NextResponse.json({ error: "Failed to update seller order" }, { status: 500 });
  }
}
