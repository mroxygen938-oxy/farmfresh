import React from "react";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions/rbac";
import { OrderTrackingClient } from "@/components/checkout/order-tracking-client";

export const metadata: Metadata = {
  title: "Order Confirmation & Live Tracking",
  description: "Track your multi-farm produce harvests and cold-chain courier telemetry.",
};

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/sign-in?callbackUrl=/orders/${orderNumber}`);
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      customer: { select: { userId: true } },
      sellerOrders: {
        include: {
          farm: {
            include: { farmer: { include: { user: { select: { name: true } } } } },
          },
          items: true,
          delivery: { include: { events: { orderBy: { recordedAt: "desc" } } } },
        },
      },
    },
  });

  if (!order) notFound();

  const isOwner = order.customer.userId === user.id;
  const canView = isOwner || isAdminRole(user.role);
  if (!canView) notFound();

  const addr = (order.shippingAddressSnapshot as Record<string, string>) || {};

  return (
    <OrderTrackingClient
      order={{
        id: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        subtotalAmount: Number(order.subtotalAmount),
        deliveryFeeTotal: Number(order.deliveryFeeTotal),
        discountAmount: Number(order.discountAmount),
        ecoDepositAmount: Number(order.ecoDepositAmount),
        tipAmount: Number(order.tipAmount),
        grandTotal: Number(order.grandTotal),
        contactlessOtpEnabled: order.contactlessOtpEnabled,
        deliveryOtpCode: order.deliveryOtpCode,
        placedAt: order.placedAt.toISOString(),
        shippingAddress: addr,
        sellerOrders: order.sellerOrders.map((so) => ({
          id: so.id,
          subOrderNumber: so.subOrderNumber,
          fulfillmentStatus: so.fulfillmentStatus,
          subtotalAmount: Number(so.subtotalAmount),
          deliveryFee: Number(so.deliveryFee),
          farmerNetAmount: Number(so.farmerNetAmount),
          commissionRate: Number(so.commissionRate),
          deliverySlotLabel: so.deliverySlotLabel,
          deliveryWindow: so.deliveryWindow,
          farm: {
            name: so.farm.name,
            slug: so.farm.slug,
            district: so.farm.district,
            hubName: so.farm.hubName,
            farmerName: so.farm.farmer.user.name,
          },
          items: so.items.map((i) => ({
            id: i.id,
            productName: i.productName,
            unitLabel: i.unitLabel,
            unitPrice: Number(i.unitPrice),
            quantity: i.quantity,
            lineTotal: Number(i.lineTotal),
          })),
          delivery: so.delivery
            ? {
                trackingCode: so.delivery.trackingCode,
                status: so.delivery.status,
                courierProvider: so.delivery.courierProvider,
                driverName: so.delivery.driverName,
                driverPhone: so.delivery.driverPhone,
                vehicleCode: so.delivery.vehicleCode,
                chamberTempCelsius: so.delivery.chamberTempCelsius
                  ? Number(so.delivery.chamberTempCelsius)
                  : null,
                humidityPercent: so.delivery.humidityPercent,
                events: so.delivery.events.map((e) => ({
                  id: e.id,
                  status: e.status,
                  title: e.title,
                  description: e.description,
                  recordedAt: e.recordedAt.toISOString(),
                })),
              }
            : null,
        })),
      }}
    />
  );
}
