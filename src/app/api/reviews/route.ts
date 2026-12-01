import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { reviewSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Sign in to submit a review" }, { status: 401 });

    let customer = user.customer;
    if (!customer) customer = await prisma.customer.create({ data: { userId: user.id } });

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid review" }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      select: { id: true, farmId: true },
    });
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    // Check if customer purchased this product
    const hasPurchased = await prisma.orderItem.findFirst({
      where: {
        productId: product.id,
        sellerOrder: { order: { customerId: customer.id } },
      },
    });

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          customerId: customer.id,
          productId: product.id,
          farmId: product.farmId,
          orderId: parsed.data.orderId ?? null,
          rating: parsed.data.rating,
          title: parsed.data.title ?? null,
          comment: parsed.data.comment,
          isVerifiedPurchase: Boolean(hasPurchased),
          status: "PUBLISHED",
        },
      });

      const stats = await tx.review.aggregate({
        where: { productId: product.id, status: "PUBLISHED" },
        _avg: { rating: true },
        _count: true,
      });

      await tx.product.update({
        where: { id: product.id },
        data: {
          averageRating: stats._avg.rating ?? 5,
          reviewCount: stats._count,
        },
      });

      const farmStats = await tx.review.aggregate({
        where: { farmId: product.farmId, status: "PUBLISHED" },
        _avg: { rating: true },
        _count: true,
      });

      await tx.farm.update({
        where: { id: product.farmId },
        data: {
          averageRating: farmStats._avg.rating ?? 5,
          reviewCount: farmStats._count,
        },
      });

      return created;
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    console.error("Create review error:", err);
    return NextResponse.json({ error: "Failed to post review" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user?.customer) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { reviewId, rating, title, comment } = (await req.json()) as {
      reviewId?: string;
      rating?: number;
      title?: string;
      comment?: string;
    };
    if (!reviewId) return NextResponse.json({ error: "reviewId required" }, { status: 400 });

    const existing = await prisma.review.findFirst({
      where: { id: reviewId, customerId: user.customer.id },
    });
    if (!existing) return NextResponse.json({ error: "Review not found" }, { status: 404 });

    const updated = await prisma.review.update({
      where: { id: existing.id },
      data: {
        rating: typeof rating === "number" ? Math.min(5, Math.max(1, rating)) : undefined,
        title: typeof title === "string" ? title : undefined,
        comment: typeof comment === "string" && comment.length >= 5 ? comment : undefined,
      },
    });
    return NextResponse.json({ review: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}
