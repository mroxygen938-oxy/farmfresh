import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { couponSchema } from "@/lib/validation/schemas";
import { CouponDiscountType } from "@prisma/client";

export async function GET() {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_COUPONS);
  if (!auth.ok) return auth.response;

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { orders: true, usages: true } } },
  });
  return NextResponse.json({ coupons });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_COUPONS);
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid coupon input" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const exists = await prisma.coupon.findUnique({ where: { code: d.code } });
    if (exists) {
      return NextResponse.json({ error: "Coupon code already exists" }, { status: 409 });
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: d.code,
        title: d.title,
        description: d.description || null,
        discountType: d.discountType as CouponDiscountType,
        discountValue: d.discountValue,
        minPurchaseAmount: d.minPurchaseAmount,
        maxDiscountAmount: d.maxDiscountAmount ?? null,
        usageLimit: d.usageLimit ?? null,
        isActive: d.isActive,
        expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      metadata: { code: coupon.code, discountValue: Number(coupon.discountValue) },
      req,
    });

    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    console.error("Admin coupon POST error:", err);
    return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_COUPONS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      id?: string;
      isActive?: boolean;
      title?: string;
      discountValue?: number;
      minPurchaseAmount?: number;
      usageLimit?: number | null;
      expiresAt?: string | null;
    };
    if (!body.id) return NextResponse.json({ error: "Coupon id required" }, { status: 400 });

    const coupon = await prisma.coupon.update({
      where: { id: body.id },
      data: {
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        ...(body.title ? { title: body.title } : {}),
        ...(typeof body.discountValue === "number" ? { discountValue: body.discountValue } : {}),
        ...(typeof body.minPurchaseAmount === "number"
          ? { minPurchaseAmount: body.minPurchaseAmount }
          : {}),
        ...(typeof body.usageLimit !== "undefined" ? { usageLimit: body.usageLimit } : {}),
        ...(typeof body.expiresAt !== "undefined"
          ? { expiresAt: body.expiresAt ? new Date(body.expiresAt) : null }
          : {}),
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: coupon.id,
      metadata: { code: coupon.code, isActive: coupon.isActive },
      req,
    });

    return NextResponse.json({ coupon });
  } catch (err) {
    console.error("Admin coupon PATCH error:", err);
    return NextResponse.json({ error: "Failed to update coupon" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_COUPONS);
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Coupon id required" }, { status: 400 });

  await prisma.coupon.delete({ where: { id } });
  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    action: "COUPON_DELETED",
    entityType: "Coupon",
    entityId: id,
    req,
  });

  return NextResponse.json({ message: "Coupon deleted" });
}
