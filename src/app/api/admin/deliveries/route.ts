import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { createNotification } from "@/lib/notifications/service";
import {
  CommissionStatus,
  DeliveryStatus,
  NotificationCategory,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";

const DELIVERY_TO_ORDER_STATUS: Partial<Record<DeliveryStatus, OrderStatus>> = {
  PENDING_DISPATCH: OrderStatus.READY_FOR_DELIVERY,
  ASSIGNED: OrderStatus.READY_FOR_DELIVERY,
  PICKED_UP: OrderStatus.SHIPPED,
  IN_TRANSIT: OrderStatus.SHIPPED,
  OUT_FOR_DELIVERY: OrderStatus.OUT_FOR_DELIVERY,
  DELIVERED: OrderStatus.DELIVERED,
  FAILED: OrderStatus.CANCELLED,
};

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_DELIVERIES);
  if (!auth.ok) return auth.response;

  const status = req.nextUrl.searchParams.get("status") as DeliveryStatus | null;

  const deliveries = await prisma.delivery.findMany({
    where: status ? { status } : undefined,
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: {
      events: { orderBy: { recordedAt: "desc" }, take: 5 },
      sellerOrder: {
        include: {
          farm: { select: { name: true, slug: true, district: true, hubName: true } },
          order: {
            select: {
              id: true,
              orderNumber: true,
              paymentMethod: true,
              paymentStatus: true,
              shippingAddressSnapshot: true,
              customer: { select: { user: { select: { name: true, phone: true } } } },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ deliveries });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_DELIVERIES);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      deliveryId?: string;
      status?: DeliveryStatus;
      driverName?: string;
      driverPhone?: string;
      vehicleCode?: string;
      chamberTempCelsius?: number;
      humidityPercent?: number;
      location?: string;
      note?: string;
      deliveryProofUrl?: string;
      recipientSignedBy?: string;
    };

    if (!body.deliveryId) {
      return NextResponse.json({ error: "deliveryId is required" }, { status: 400 });
    }

    const delivery = await prisma.delivery.findUnique({
      where: { id: body.deliveryId },
      include: {
        sellerOrder: {
          include: {
            order: { include: { customer: true } },
            farmer: true,
            commission: true,
          },
        },
      },
    });
    if (!delivery) {
      return NextResponse.json({ error: "Delivery not found" }, { status: 404 });
    }

    const nextStatus = body.status ?? delivery.status;
    const isCompletingDelivery =
      nextStatus === DeliveryStatus.DELIVERED && delivery.status !== DeliveryStatus.DELIVERED;

    await prisma.$transaction(async (tx) => {
      await tx.delivery.update({
        where: { id: delivery.id },
        data: {
          status: nextStatus,
          ...(typeof body.driverName === "string" ? { driverName: body.driverName } : {}),
          ...(typeof body.driverPhone === "string" ? { driverPhone: body.driverPhone } : {}),
          ...(typeof body.vehicleCode === "string" ? { vehicleCode: body.vehicleCode } : {}),
          ...(typeof body.chamberTempCelsius === "number"
            ? { chamberTempCelsius: body.chamberTempCelsius }
            : {}),
          ...(typeof body.humidityPercent === "number" ? { humidityPercent: body.humidityPercent } : {}),
          ...(body.deliveryProofUrl ? { deliveryProofUrl: body.deliveryProofUrl } : {}),
          ...(body.recipientSignedBy ? { recipientSignedBy: body.recipientSignedBy } : {}),
          ...(isCompletingDelivery ? { deliveredAt: new Date() } : {}),
        },
      });

      await tx.deliveryTracking.create({
        data: {
          deliveryId: delivery.id,
          status: nextStatus,
          title: `Dispatch Update: ${nextStatus.replace(/_/g, " ")}`,
          description:
            body.note ||
            (isCompletingDelivery ? "Delivered fresh in insulated crate" : "Cold-chain telemetry logged"),
          location: body.location || delivery.sellerOrder.order.orderNumber,
          tempCelsius: body.chamberTempCelsius ?? delivery.chamberTempCelsius ?? undefined,
        },
      });

      const mappedOrderStatus = DELIVERY_TO_ORDER_STATUS[nextStatus];
      if (mappedOrderStatus) {
        await tx.sellerOrder.update({
          where: { id: delivery.sellerOrderId },
          data: {
            fulfillmentStatus: mappedOrderStatus,
            ...(isCompletingDelivery ? { deliveredAt: new Date() } : {}),
          },
        });
      }

      // Release farmer commission from PENDING -> AVAILABLE when suborder is delivered
      if (isCompletingDelivery) {
        const comm = delivery.sellerOrder.commission;
        if (comm && comm.status === CommissionStatus.PENDING) {
          await tx.commission.update({
            where: { id: comm.id },
            data: { status: CommissionStatus.AVAILABLE, settledAt: new Date() },
          });
          await tx.farmer.update({
            where: { id: delivery.sellerOrder.farmerId },
            data: {
              pendingBalance: { decrement: comm.netFarmerAmount },
              availableBalance: { increment: comm.netFarmerAmount },
            },
          });
        }
      }

      // Aggregate parent Order status across sibling SellerOrders
      const siblings = await tx.sellerOrder.findMany({
        where: { orderId: delivery.sellerOrder.orderId },
      });
      const allDelivered = siblings.every((s) => s.fulfillmentStatus === OrderStatus.DELIVERED);
      const someDelivered = siblings.some((s) => s.fulfillmentStatus === OrderStatus.DELIVERED);

      if (allDelivered) {
        await tx.order.update({
          where: { id: delivery.sellerOrder.orderId },
          data: {
            orderStatus: OrderStatus.DELIVERED,
            ...(delivery.sellerOrder.order.paymentMethod === PaymentMethod.CASH_ON_DELIVERY
              ? { paymentStatus: PaymentStatus.PAID }
              : {}),
          },
        });
        if (delivery.sellerOrder.order.paymentMethod === PaymentMethod.CASH_ON_DELIVERY) {
          await tx.payment.updateMany({
            where: { orderId: delivery.sellerOrder.orderId, status: { not: PaymentStatus.PAID } },
            data: { status: PaymentStatus.PAID, paidAt: new Date() },
          });
        }
      } else if (someDelivered) {
        await tx.order.update({
          where: { id: delivery.sellerOrder.orderId },
          data: { orderStatus: OrderStatus.PARTIALLY_DELIVERED },
        });
      } else if (mappedOrderStatus) {
        await tx.order.update({
          where: { id: delivery.sellerOrder.orderId },
          data: { orderStatus: mappedOrderStatus },
        });
      }
    });

    await createNotification({
      userId: delivery.sellerOrder.order.customer.userId,
      category: NotificationCategory.DELIVERY,
      title: `Delivery ${nextStatus.replace(/_/g, " ")}`,
      message: `Parcel ${delivery.trackingCode} for #${delivery.sellerOrder.order.orderNumber} is ${nextStatus.replace(/_/g, " ").toLowerCase()}.`,
      linkUrl: `/orders/${delivery.sellerOrder.order.orderNumber}`,
    });

    if (isCompletingDelivery) {
      await createNotification({
        userId: delivery.sellerOrder.farmer.userId,
        category: NotificationCategory.PAYOUT,
        title: `Funds Available from #${delivery.sellerOrder.subOrderNumber}`,
        message: `Delivery confirmed. Net earnings are now unlocked in your available payout balance.`,
        linkUrl: "/farmer?tab=payouts",
      });
    }

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: `DELIVERY_${nextStatus}`,
      entityType: "Delivery",
      entityId: delivery.id,
      metadata: {
        trackingCode: delivery.trackingCode,
        chamberTempCelsius: body.chamberTempCelsius,
        driverName: body.driverName,
      },
      req,
    });

    return NextResponse.json({ message: "Delivery updated" });
  } catch (err) {
    console.error("Admin delivery PATCH error:", err);
    return NextResponse.json({ error: "Failed to update delivery" }, { status: 500 });
  }
}
