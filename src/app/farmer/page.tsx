import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { FarmerDashboardClient } from "@/components/farmer/farmer-dashboard-client";

export const metadata: Metadata = {
  title: "Farmer Portal & Grower Dashboard",
  description: "Manage farm produce inventory, morning dispatch manifests, commissions, and payout requests.",
};

export const dynamic = "force-dynamic";

export default async function FarmerDashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/farmer");
  }
  if (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
    redirect("/farmer/register");
  }

  const farmer = await prisma.farmer.findUnique({
    where: { userId: user.id },
    include: {
      farm: true,
      documents: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!farmer) {
    redirect("/farmer/register");
  }

  const [categories, products, sellerOrders, payouts, commissions, movements] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
    farmer.farm
      ? prisma.product.findMany({
          where: { farmId: farmer.farm.id, deletedAt: null },
          orderBy: { updatedAt: "desc" },
          include: {
            category: { select: { name: true } },
            inventory: true,
            images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          },
        })
      : [],
    prisma.sellerOrder.findMany({
      where: { farmerId: farmer.id },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        items: true,
        delivery: { select: { trackingCode: true } },
        order: {
          select: {
            orderNumber: true,
            placedAt: true,
            shippingAddressSnapshot: true,
            customer: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.payout.findMany({
      where: { farmerId: farmer.id },
      orderBy: { requestedAt: "desc" },
    }),
    prisma.commission.findMany({
      where: { farmerId: farmer.id },
      orderBy: { createdAt: "desc" },
      include: { sellerOrder: { select: { subOrderNumber: true } } },
    }),
    farmer.farm
      ? prisma.inventoryMovement.findMany({
          where: { inventory: { product: { farmId: farmer.farm.id } } },
          orderBy: { createdAt: "desc" },
          take: 25,
          include: { inventory: { include: { product: { select: { name: true } } } } },
        })
      : [],
  ]);

  return (
    <FarmerDashboardClient
      userName={user.name}
      farmer={{
        id: farmer.id,
        status: farmer.status,
        allowUnapprovedSell: farmer.allowUnapprovedSell,
        availableBalance: Number(farmer.availableBalance),
        pendingBalance: Number(farmer.pendingBalance),
        totalPaidOut: Number(farmer.totalPaidOut),
        payoutMethod: farmer.payoutMethod,
        payoutAccountName: farmer.payoutAccountName,
        payoutAccountNumber: farmer.payoutAccountNumber,
        rejectionReason: farmer.rejectionReason,
      }}
      farm={
        farmer.farm
          ? {
              id: farmer.farm.id,
              name: farmer.farm.name,
              slug: farmer.farm.slug,
              tagline: farmer.farm.tagline,
              description: farmer.farm.description,
              story: farmer.farm.story,
              address: farmer.farm.address,
              district: farmer.farm.district,
              city: farmer.farm.city,
              hubName: farmer.farm.hubName,
              bannerImage: farmer.farm.bannerImage,
              profileImage: farmer.farm.profileImage,
              baseDeliveryFee: Number(farmer.farm.baseDeliveryFee),
              freeDeliveryMinOrder: Number(farmer.farm.freeDeliveryMinOrder),
              isVerified: farmer.farm.isVerified,
              averageRating: Number(farmer.farm.averageRating),
            }
          : null
      }
      documents={farmer.documents}
      categories={categories}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        categoryId: p.categoryId,
        categoryName: p.category.name,
        shortDescription: p.shortDescription,
        description: p.description,
        price: Number(p.price),
        compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
        unit: p.unit,
        unitWeightLabel: p.unitWeightLabel,
        status: p.status,
        isOrganic: p.isOrganic,
        isSeasonal: p.isSeasonal,
        harvestWindow: p.harvestWindow,
        brixIndex: p.brixIndex ? Number(p.brixIndex) : null,
        stockQuantity: p.inventory?.stockQuantity ?? 0,
        lowStockThreshold: p.inventory?.lowStockThreshold ?? 10,
        imageUrl: p.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
        totalSold: p.totalSold,
      }))}
      orders={sellerOrders.map((so) => {
        const addr = (so.order.shippingAddressSnapshot as Record<string, string>) || {};
        return {
          id: so.id,
          subOrderNumber: so.subOrderNumber,
          orderNumber: so.order.orderNumber,
          fulfillmentStatus: so.fulfillmentStatus,
          subtotalAmount: Number(so.subtotalAmount),
          farmerNetAmount: Number(so.farmerNetAmount),
          commissionAmount: Number(so.commissionAmount),
          customerName: so.order.customer.user.name,
          deliveryArea: addr.area ? `${addr.area}, ${addr.district || ""}` : "Dhaka",
          deliverySlotLabel: so.deliverySlotLabel,
          deliveryWindow: so.deliveryWindow,
          customerNote: so.customerNote,
          placedAt: so.order.placedAt.toISOString(),
          trackingCode: so.delivery?.trackingCode ?? null,
          items: so.items.map((i) => ({
            id: i.id,
            productName: i.productName,
            quantity: i.quantity,
            unitLabel: i.unitLabel,
            lineTotal: Number(i.lineTotal),
          })),
        };
      })}
      payouts={payouts.map((py) => ({
        id: py.id,
        payoutNumber: py.payoutNumber,
        amount: Number(py.amount),
        method: py.method,
        status: py.status,
        externalReference: py.externalReference,
        requestedAt: py.requestedAt.toISOString(),
        paidAt: py.paidAt ? py.paidAt.toISOString() : null,
      }))}
      commissions={commissions.map((c) => ({
        id: c.id,
        subOrderNumber: c.sellerOrder.subOrderNumber,
        grossAmount: Number(c.grossAmount),
        commissionAmount: Number(c.commissionAmount),
        netFarmerAmount: Number(c.netFarmerAmount),
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      }))}
      movements={movements.map((m) => ({
        id: m.id,
        productName: m.inventory.product.name,
        type: m.type,
        quantityDelta: m.quantityDelta,
        previousQty: m.previousQty,
        newQty: m.newQty,
        reason: m.reason,
        createdAt: m.createdAt.toISOString(),
      }))}
    />
  );
}
