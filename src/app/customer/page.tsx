import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { ACTIVE_PRODUCT_WHERE } from "@/lib/marketplace/queries";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CustomerDashboardClient } from "@/components/customer/customer-dashboard-client";

export const metadata: Metadata = {
  title: "Customer Account & Harvest Subscriptions",
  description: "Manage FarmFresh orders, recurring weekly harvest boxes, saved addresses, and wishlist items.",
};

export const dynamic = "force-dynamic";

export default async function CustomerDashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/customer");
  }

  let customer = user.customer;
  if (!customer) {
    customer = await prisma.customer.create({ data: { userId: user.id } });
  }

  const [orders, subscriptions, addresses, wishlist, farmFollows, reviews, notifications, candidates] =
    await Promise.all([
      prisma.order.findMany({
        where: { customerId: customer.id },
        orderBy: { placedAt: "desc" },
        include: {
          sellerOrders: {
            include: {
              farm: { select: { name: true, slug: true } },
              delivery: { select: { trackingCode: true } },
              _count: { select: { items: true } },
            },
          },
        },
      }),
      prisma.subscription.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        include: {
          items: { include: { product: { select: { name: true } } } },
        },
      }),
      prisma.address.findMany({
        where: { customerId: customer.id },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      }),
      prisma.wishlist.findUnique({
        where: { customerId: customer.id },
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: { take: 1 },
                  farm: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
      prisma.farmFollow.findMany({
        where: { customerId: customer.id },
        include: {
          farm: { select: { id: true, name: true, slug: true, district: true, profileImage: true, averageRating: true } },
        },
      }),
      prisma.review.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        include: { product: { select: { name: true, slug: true } } },
      }),
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.product.findMany({
        where: ACTIVE_PRODUCT_WHERE,
        take: 8,
        select: { id: true, name: true, price: true, unitWeightLabel: true },
      }),
    ]);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <SiteHeader />
      <main className="flex-1 w-full">
        <CustomerDashboardClient
          profile={{
            name: user.name,
            email: user.email,
            phone: user.phone,
            image: user.image,
            memberSince: user.createdAt.toISOString(),
            preferredDeliveryZone: user.profile?.preferredDeliveryZone ?? null,
            dietaryPreferences: customer.dietaryPreferences,
            whatsappAlerts: user.profile?.whatsappAlerts ?? true,
            smsAlerts: user.profile?.smsAlerts ?? true,
            coldChainAlerts: user.profile?.coldChainAlerts ?? true,
          }}
          orders={orders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            orderStatus: o.orderStatus,
            paymentStatus: o.paymentStatus,
            paymentMethod: o.paymentMethod,
            grandTotal: Number(o.grandTotal),
            placedAt: o.placedAt.toISOString(),
            sellerOrders: o.sellerOrders.map((so) => ({
              id: so.id,
              subOrderNumber: so.subOrderNumber,
              fulfillmentStatus: so.fulfillmentStatus,
              farmName: so.farm.name,
              farmSlug: so.farm.slug,
              itemCount: so._count.items,
              trackingCode: so.delivery?.trackingCode ?? null,
            })),
          }))}
          subscriptions={subscriptions.map((s) => ({
            id: s.id,
            title: s.title,
            subtitle: s.subtitle,
            frequency: s.frequency,
            status: s.status,
            deliveryDay: s.deliveryDay,
            deliveryTimeSlot: s.deliveryTimeSlot,
            discountPercent: Number(s.discountPercent),
            estimatedBoxTotal: Number(s.estimatedBoxTotal),
            nextDispatchDate: s.nextDispatchDate.toISOString(),
            bannerImage: s.bannerImage,
            originSummary: s.originSummary,
            items: s.items.map((i) => ({
              id: i.id,
              productName: i.product.name,
              quantity: i.quantity,
              unitLabel: i.unitLabel,
            })),
          }))}
          addresses={addresses}
          wishlistProducts={(wishlist?.items || []).map((wi) => ({
            id: wi.product.id,
            name: wi.product.name,
            slug: wi.product.slug,
            price: Number(wi.product.price),
            unitWeightLabel: wi.product.unitWeightLabel,
            imageUrl: wi.product.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
            farmName: wi.product.farm.name,
          }))}
          followedFarms={farmFollows.map((ff) => ({
            id: ff.farm.id,
            name: ff.farm.name,
            slug: ff.farm.slug,
            district: ff.farm.district,
            profileImage: ff.farm.profileImage,
            averageRating: Number(ff.farm.averageRating),
          }))}
          reviews={reviews.map((r) => ({
            id: r.id,
            productName: r.product.name,
            productSlug: r.product.slug,
            rating: r.rating,
            comment: r.comment,
            createdAt: r.createdAt.toISOString(),
          }))}
          notifications={notifications.map((n) => ({
            ...n,
            createdAt: n.createdAt.toISOString(),
          }))}
          boxCandidateProducts={candidates.map((c) => ({
            id: c.id,
            name: c.name,
            price: Number(c.price),
            unitWeightLabel: c.unitWeightLabel,
          }))}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
