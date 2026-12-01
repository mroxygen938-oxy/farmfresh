import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { createNotification } from "@/lib/notifications/service";
import {
  CommissionStatus,
  InventoryMovementType,
  NotificationCategory,
  OrderStatus,
} from "@prisma/client";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { orderNumber } = await context.params;
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      customer: { select: { userId: true } },
      payments: true,
      sellerOrders: {
        include: {
          farm: { include: { farmer: { include: { user: { select: { name: true, phone: true } } } } } },
          items: { include: { product: { include: { images: { take: 1 } } } } },
          delivery: { include: { events: { orderBy: { recordedAt: "asc" } } } },
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN" || user.role === "STAFF";
  if (!isAdmin && order.customer.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ order });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderNumber } = await context.params;
    const { action, reason } = (await req.json()) as { action?: string; reason?: string };

    if (action !== "CANCEL") {
      return NextResponse.json({ error: "Unsupported customer order action" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        customer: true,
        sellerOrders: {
          include: {
            items: { include: { product: { include: { inventory: true } } } },
            commission: true,
          },
        },
      },
    });

    if (!order || order.customer.userId !== user.id) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const cancellableStatuses: OrderStatus[] = [OrderStatus.ORDER_PLACED, OrderStatus.ORDER_CONFIRMED];
    if (!cancellableStatuses.includes(order.orderStatus)) {
      return NextResponse.json(
        { error: "Order can no longer be cancelled because harvest preparation or dispatch has started." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { orderStatus: OrderStatus.CANCELLED },
      });

      for (const so of order.sellerOrders) {
        await tx.sellerOrder.update({
          where: { id: so.id },
          data: {
            fulfillmentStatus: OrderStatus.CANCELLED,
            cancelledAt: new Date(),
            rejectionReason: reason || "Cancelled by customer",
          },
        });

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
                reason: `Customer cancelled order ${order.orderNumber}`,
                referenceId: order.orderNumber,
                actorId: user.id,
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
      }
    });

    await createNotification({
      userId: user.id,
      category: NotificationCategory.ORDER,
      title: `Order #${order.orderNumber} Cancelled`,
      message: "Your order was cancelled and inventory has been released.",
      linkUrl: `/orders/${order.orderNumber}`,
    });

    return NextResponse.json({ message: "Order cancelled successfully" });
  } catch (err) {
    console.error("Cancel order error:", err);
    return NextResponse.json({ error: "Failed to cancel order" }, { status: 500 });
  }
}
