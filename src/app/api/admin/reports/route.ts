import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission } from "@/lib/admin/audit";
import { OrderStatus, PayoutStatus } from "@prisma/client";

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.VIEW_ANALYTICS);
  if (!auth.ok) return auth.response;

  const format = req.nextUrl.searchParams.get("format");
  const report = req.nextUrl.searchParams.get("report") || "orders";

  if (format === "csv") {
    const finAuth = await requireAdminPermission(PERMISSIONS.VIEW_FINANCIAL_REPORTS);
    if (!finAuth.ok) return finAuth.response;

    if (report === "payouts") {
      const payouts = await prisma.payout.findMany({
        orderBy: { requestedAt: "desc" },
        include: { farmer: { include: { farm: { select: { name: true } } } } },
      });
      const rows = [
        ["PayoutNumber", "Farm", "AmountBDT", "Method", "Status", "ExternalRef", "RequestedAt", "PaidAt"],
        ...payouts.map((p) => [
          p.payoutNumber,
          p.farmer.farm?.name || "",
          Number(p.amount).toFixed(2),
          p.method,
          p.status,
          p.externalReference || "",
          p.requestedAt.toISOString(),
          p.paidAt ? p.paidAt.toISOString() : "",
        ]),
      ];
      const csv = rows.map((r) => r.map(escapeCsv).join(",")).join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="farmfresh-payouts-${Date.now()}.csv"`,
        },
      });
    }

    const orders = await prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      include: { customer: { include: { user: { select: { name: true, email: true } } } } },
    });
    const rows = [
      ["OrderNumber", "Customer", "Email", "SubtotalBDT", "DeliveryBDT", "DiscountBDT", "GrandTotalBDT", "PaymentMethod", "PaymentStatus", "OrderStatus", "PlacedAt"],
      ...orders.map((o) => [
        o.orderNumber,
        o.customer.user.name,
        o.customer.user.email,
        Number(o.subtotalAmount).toFixed(2),
        Number(o.deliveryFeeTotal).toFixed(2),
        Number(o.discountAmount).toFixed(2),
        Number(o.grandTotal).toFixed(2),
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        o.placedAt.toISOString(),
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsv).join(",")).join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="farmfresh-orders-${Date.now()}.csv"`,
      },
    });
  }

  const [
    orderAgg,
    commissionAgg,
    pendingPayoutAgg,
    totalCustomers,
    approvedFarms,
    pendingFarms,
    activeProducts,
    topProducts,
    topFarms,
    recentOrders,
    categoryCounts,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { orderStatus: { not: OrderStatus.CANCELLED } },
      _sum: { grandTotal: true, subtotalAmount: true },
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
        images: { take: 1, select: { url: true } },
      },
    }),
    prisma.farm.findMany({
      where: { isVerified: true, deletedAt: null },
      orderBy: [{ averageRating: "desc" }, { reviewCount: "desc" }],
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
    prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      take: 8,
      select: {
        id: true,
        orderNumber: true,
        grandTotal: true,
        orderStatus: true,
        paymentStatus: true,
        placedAt: true,
        customer: { select: { user: { select: { name: true } } } },
      },
    }),
    prisma.category.findMany({
      where: { deletedAt: null },
      select: { name: true, _count: { select: { products: true } } },
    }),
  ]);

  return NextResponse.json({
    kpis: {
      grossMarketplaceValue: Number(orderAgg._sum.grandTotal ?? 0),
      totalOrders: orderAgg._count,
      platformCommission: Number(commissionAgg._sum.commissionAmount ?? 0),
      farmerNetPayable: Number(commissionAgg._sum.netFarmerAmount ?? 0),
      pendingPayoutAmount: Number(pendingPayoutAgg._sum.amount ?? 0),
      pendingPayoutCount: pendingPayoutAgg._count,
      totalCustomers,
      approvedFarms,
      pendingFarms,
      activeProducts,
    },
    topProducts: topProducts.map((p) => ({ ...p, price: Number(p.price), averageRating: Number(p.averageRating) })),
    topFarms: topFarms.map((f) => ({ ...f, averageRating: Number(f.averageRating) })),
    recentOrders: recentOrders.map((o) => ({ ...o, grandTotal: Number(o.grandTotal) })),
    categoryDistribution: categoryCounts.map((c) => ({ name: c.name, count: c._count.products })),
  });
}
