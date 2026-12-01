import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { AccountStatus, UserRole } from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CUSTOMERS);
  if (!auth.ok) return auth.response;

  const q = req.nextUrl.searchParams.get("q")?.trim();

  const customers = await prisma.customer.findMany({
    where: q
      ? {
          user: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
            ],
          },
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true } },
      _count: { select: { orders: true, reviews: true, subscriptions: true } },
    },
  });

  const totalsByCustomer = await prisma.order.groupBy({
    by: ["customerId"],
    _sum: { grandTotal: true },
  });
  const totalMap = new Map(totalsByCustomer.map((t) => [t.customerId, Number(t._sum.grandTotal ?? 0)]));

  return NextResponse.json({
    customers: customers.map((c) => ({
      ...c,
      totalSpent: totalMap.get(c.id) ?? 0,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CUSTOMERS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as { userId?: string; status?: AccountStatus };
    if (!body.userId || !body.status) {
      return NextResponse.json({ error: "userId and status are required" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: body.userId, role: UserRole.CUSTOMER },
      data: { status: body.status },
      select: { id: true, email: true, status: true },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: `CUSTOMER_STATUS_${body.status}`,
      entityType: "User",
      entityId: updated.id,
      metadata: { email: updated.email },
      req,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Admin customer PATCH error:", err);
    return NextResponse.json({ error: "Failed to update customer" }, { status: 500 });
  }
}
