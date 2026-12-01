import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { calculateCouponDiscount } from "@/lib/calculations";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = (await req.json()) as { code?: string; subtotal?: number };
    if (!code || typeof subtotal !== "number") {
      return NextResponse.json({ error: "Coupon code and subtotal are required" }, { status: 400 });
    }

    const normalized = code.toUpperCase().trim();
    const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
    if (!coupon || !coupon.isActive) {
      return NextResponse.json({ error: "Invalid or inactive coupon code" }, { status: 404 });
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) {
      return NextResponse.json({ error: "This coupon is not active yet" }, { status: 400 });
    }
    if (coupon.expiresAt && coupon.expiresAt < now) {
      return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
    }

    const user = await getSessionUser();
    if (user?.customer) {
      const userUses = await prisma.couponUsage.count({
        where: { couponId: coupon.id, customerId: user.customer.id },
      });
      if (userUses >= coupon.perCustomerLimit) {
        return NextResponse.json({ error: "You have already reached the usage limit for this coupon" }, { status: 400 });
      }
    }

    const calc = calculateCouponDiscount({
      subtotal,
      discountType: coupon.discountType,
      discountValue: Number(coupon.discountValue),
      minPurchaseAmount: Number(coupon.minPurchaseAmount),
      maxDiscountAmount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
    });

    if (!calc.eligible) {
      return NextResponse.json({ error: calc.reason }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        title: coupon.title,
        discountType: coupon.discountType,
        discountValue: Number(coupon.discountValue),
      },
      discountAmount: calc.discountAmount,
    });
  } catch {
    return NextResponse.json({ error: "Failed to validate coupon" }, { status: 500 });
  }
}
