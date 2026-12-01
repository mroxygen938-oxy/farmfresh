import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions/rbac";
import { getDeliveryAreasList } from "@/lib/marketplace/queries";
import { OrderStatus, PayoutStatus, UserRole } from "@prisma/client";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";

export const metadata: Metadata = {
  title: "Admin Operations Platform",
  description: "Marketplace governance, farmer KYC approvals, cold-chain dispatch, payouts, RBAC, and analytics.",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/admin");
  }
  if (!isAdminRole(user.role)) {
    redirect("/");
  }

  const grantedPermissions =
    user.staffRole?.permissions.map((rp) => rp.permission.key) ?? [];

  const [
    orderAgg,
    commAgg,
    pendingPayoutAgg,
    totalCustomers,
    approvedFarms,
    pendingFarms,
    activeProducts,
    topProducts,
    topFarms,
    categoryCounts,
    farmers,
    customers,
    customerSpendGroups,
    products,
    categories,
    orders,
    deliveries,
    payouts,
    coupons,
    reviews,
    banners,
    faqs,
    seasonalHarvests,
    staffUsers,
    roles,
    permissions,
    auditLogs,
    commSetting,
    taxSetting,
    deliveryAreas,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { orderStatus: { not: OrderStatus.CANCELLED } },
      _sum: { grandTotal: true },
      _count: true,
    }),
    prisma.commission.aggregate({
      where: { status: { not: "REVERSED" } },
      _sum: { commissionAmount: true, netFarmerAmount: true },
    }),
    prisma.payout.aggregate({
      where: { status: { in: [PayoutStatus.REQUESTED, PayoutStatus.PENDING_REVIEW, PayoutStatus.APPROVED] } },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.customer.count(),
    prisma.farm.count({ where: { isVerified: true, isActive: true, deletedAt: null } }),
    prisma.farmer.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.product.count({ where: { status: "ACTIVE", deletedAt: null } }),
    prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: { totalSold: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        totalSold: true,
        averageRating: true,
        farm: { select: { name: true } },
      },
    }),
    prisma.farm.findMany({
      where: { isVerified: true, deletedAt: null },
      orderBy: { averageRating: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        slug: true,
        district: true,
        averageRating: true,
        reviewCount: true,
        _count: { select: { sellerOrders: true, products: true } },
      },
    }),
    prisma.category.findMany({
      where: { deletedAt: null },
      select: { name: true, _count: { select: { products: true } } },
    }),
    prisma.farmer.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        farm: { include: { _count: { select: { products: true } } } },
        documents: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.customer.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, status: true } },
        _count: { select: { orders: true } },
      },
    }),
    prisma.order.groupBy({
      by: ["customerId"],
      _sum: { grandTotal: true },
    }),
    prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 60,
      include: {
        farm: { select: { name: true } },
        category: { select: { name: true } },
        inventory: { select: { stockQuantity: true } },
      },
    }),
    prisma.category.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      take: 50,
      include: { customer: { include: { user: { select: { name: true } } } } },
    }),
    prisma.delivery.findMany({
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        sellerOrder: {
          include: {
            farm: { select: { name: true } },
            order: { select: { orderNumber: true } },
          },
        },
      },
    }),
    prisma.payout.findMany({
      orderBy: { requestedAt: "desc" },
      include: { farmer: { include: { farm: { select: { name: true } } } } },
    }),
    prisma.coupon.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.review.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        product: { select: { name: true } },
        customer: { include: { user: { select: { name: true } } } },
      },
    }),
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.fAQ.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] }),
    prisma.seasonalHarvest.findMany({
      orderBy: { createdAt: "desc" },
      include: { farm: { select: { name: true } } },
    }),
    prisma.user.findMany({
      where: { role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF] }, deletedAt: null },
      include: { staffRole: { select: { name: true } } },
    }),
    prisma.staffRole.findMany({
      orderBy: { tier: "asc" },
      include: { permissions: { where: { granted: true }, select: { permissionId: true } } },
    }),
    prisma.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.systemSetting.findUnique({ where: { key: "commission_settings" } }),
    prisma.systemSetting.findUnique({ where: { key: "tax_settings" } }),
    getDeliveryAreasList(),
  ]);

  const spendMap = new Map(
    customerSpendGroups.map((g) => [g.customerId, Number(g._sum.grandTotal ?? 0)])
  );
  const commVal = (commSetting?.value as { defaultCommissionPercent?: number; minPayoutAmount?: number } | null) || {};
  const taxVal = (taxSetting?.value as { taxEnabled?: boolean; defaultTaxRatePercent?: number } | null) || {};

  return (
    <AdminDashboardClient
      operator={{
        name: user.name,
        email: user.email,
        role: user.role,
        staffRoleName: user.staffRole?.name ?? null,
      }}
      grantedPermissions={grantedPermissions}
      overview={{
        kpis: {
          grossMarketplaceValue: Number(orderAgg._sum.grandTotal ?? 0),
          totalOrders: orderAgg._count,
          platformCommission: Number(commAgg._sum.commissionAmount ?? 0),
          farmerNetPayable: Number(commAgg._sum.netFarmerAmount ?? 0),
          pendingPayoutAmount: Number(pendingPayoutAgg._sum.amount ?? 0),
          pendingPayoutCount: pendingPayoutAgg._count,
          totalCustomers,
          approvedFarms,
          pendingFarms,
          activeProducts,
        },
        topProducts: topProducts.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          price: Number(p.price),
          totalSold: p.totalSold,
          averageRating: Number(p.averageRating),
          farmName: p.farm.name,
        })),
        topFarms: topFarms.map((f) => ({
          id: f.id,
          name: f.name,
          slug: f.slug,
          district: f.district,
          averageRating: Number(f.averageRating),
          reviewCount: f.reviewCount,
          orderCount: f._count.sellerOrders,
          productCount: f._count.products,
        })),
        categoryDistribution: categoryCounts.map((c) => ({ name: c.name, count: c._count.products })),
        recentOrders: orders.slice(0, 6).map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customer.user.name,
          grandTotal: Number(o.grandTotal),
          orderStatus: o.orderStatus,
          placedAt: o.placedAt.toISOString(),
        })),
      }}
      farmers={farmers.map((f) => ({
        id: f.id,
        status: f.status,
        availableBalance: Number(f.availableBalance),
        pendingBalance: Number(f.pendingBalance),
        commissionRateOverride: f.commissionRateOverride ? Number(f.commissionRateOverride) : null,
        user: f.user,
        farm: f.farm
          ? {
              id: f.farm.id,
              name: f.farm.name,
              slug: f.farm.slug,
              district: f.farm.district,
              isVerified: f.farm.isVerified,
              isFeatured: f.farm.isFeatured,
              isOrganicCertified: f.farm.isOrganicCertified,
              productCount: f.farm._count.products,
            }
          : null,
        documents: f.documents.map((d) => ({
          id: d.id,
          type: d.type,
          title: d.title,
          fileUrl: d.fileUrl,
          verificationStatus: d.verificationStatus,
        })),
      }))}
      customers={customers.map((c) => ({
        id: c.id,
        userId: c.user.id,
        name: c.user.name,
        email: c.user.email,
        phone: c.user.phone,
        status: c.user.status,
        orderCount: c._count.orders,
        totalSpent: spendMap.get(c.id) ?? 0,
      }))}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        farmName: p.farm.name,
        categoryName: p.category.name,
        price: Number(p.price),
        status: p.status,
        isFeatured: p.isFeatured,
        isBestSeller: p.isBestSeller,
        stockQty: p.inventory?.stockQuantity ?? 0,
      }))}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        bengaliName: c.bengaliName,
        terroirOrigin: c.terroirOrigin,
        sortOrder: c.sortOrder,
        isActive: c.isActive,
        productCount: c._count.products,
      }))}
      orders={orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer.user.name,
        grandTotal: Number(o.grandTotal),
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        placedAt: o.placedAt.toISOString(),
      }))}
      deliveries={deliveries.map((d) => ({
        id: d.id,
        trackingCode: d.trackingCode,
        status: d.status,
        driverName: d.driverName,
        vehicleCode: d.vehicleCode,
        chamberTempCelsius: d.chamberTempCelsius ? Number(d.chamberTempCelsius) : null,
        orderNumber: d.sellerOrder.order.orderNumber,
        subOrderNumber: d.sellerOrder.subOrderNumber,
        farmName: d.sellerOrder.farm.name,
      }))}
      payouts={payouts.map((py) => ({
        id: py.id,
        payoutNumber: py.payoutNumber,
        farmName: py.farmer.farm?.name || "Grower",
        amount: Number(py.amount),
        method: py.method,
        status: py.status,
        externalReference: py.externalReference,
        requestedAt: py.requestedAt.toISOString(),
      }))}
      coupons={coupons.map((cp) => ({
        id: cp.id,
        code: cp.code,
        title: cp.title,
        discountType: cp.discountType,
        discountValue: Number(cp.discountValue),
        minPurchaseAmount: Number(cp.minPurchaseAmount),
        usedCount: cp.usedCount,
        isActive: cp.isActive,
      }))}
      reviews={reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        status: r.status,
        productName: r.product.name,
        customerName: r.customer.user.name,
      }))}
      cms={{
        banners: banners.map((b) => ({
          id: b.id,
          placement: b.placement,
          badgeText: b.badgeText,
          title: b.title,
          subtitle: b.subtitle,
          isActive: b.isActive,
        })),
        faqs: faqs.map((f) => ({
          id: f.id,
          category: f.category,
          question: f.question,
          answer: f.answer,
          isPublished: f.isPublished,
        })),
        seasonalHarvests: seasonalHarvests.map((s) => ({
          id: s.id,
          varietyName: s.varietyName,
          seasonName: s.seasonName,
          status: s.status,
          farmName: s.farm.name,
        })),
      }}
      staff={{
        staffUsers: staffUsers.map((su) => ({
          id: su.id,
          name: su.name,
          email: su.email,
          role: su.role,
          status: su.status,
          staffRoleName: su.staffRole?.name ?? null,
        })),
        roles: roles.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          tier: r.tier,
          grantedPermissionIds: r.permissions.map((p) => p.permissionId),
        })),
        permissions: permissions.map((p) => ({
          id: p.id,
          key: p.key,
          name: p.name,
          module: p.module,
        })),
        auditLogs: auditLogs.map((a) => ({
          id: a.id,
          actorEmail: a.actorEmail,
          action: a.action,
          entityType: a.entityType,
          hash: a.hash,
          createdAt: a.createdAt.toISOString(),
        })),
      }}
      settings={{
        commissionPercent: Number(commVal.defaultCommissionPercent ?? 15),
        minPayoutAmount: Number(commVal.minPayoutAmount ?? 500),
        taxEnabled: Boolean(taxVal.taxEnabled ?? false),
        defaultTaxRatePercent: Number(taxVal.defaultTaxRatePercent ?? 0),
        deliveryAreas: deliveryAreas.map((d) => ({
          id: d.id,
          zoneCode: d.zoneCode,
          name: d.name,
          baseFee: d.baseFee,
          freeThreshold: d.freeThreshold,
          isActive: d.isActive,
        })),
      }}
    />
  );
}
