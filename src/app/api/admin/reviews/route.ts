import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { ReviewStatus } from "@prisma/client";

async function syncRatings(productId: string, farmId: string) {
  const prodAgg = await prisma.review.aggregate({
    where: { productId, status: ReviewStatus.PUBLISHED },
    _avg: { rating: true },
    _count: true,
  });
  await prisma.product.update({
    where: { id: productId },
    data: {
      averageRating: prodAgg._avg.rating ? Number(prodAgg._avg.rating.toFixed(2)) : 5.0,
      reviewCount: prodAgg._count,
    },
  });
  const farmAgg = await prisma.review.aggregate({
    where: { farmId, status: ReviewStatus.PUBLISHED },
    _avg: { rating: true },
    _count: true,
  });
  await prisma.farm.update({
    where: { id: farmId },
    data: {
      averageRating: farmAgg._avg.rating ? Number(farmAgg._avg.rating.toFixed(2)) : 5.0,
      reviewCount: farmAgg._count,
    },
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MODERATE_REVIEWS);
  if (!auth.ok) return auth.response;

  const status = req.nextUrl.searchParams.get("status") as ReviewStatus | null;

  const reviews = await prisma.review.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      customer: { select: { user: { select: { name: true, email: true } } } },
      product: { select: { id: true, name: true, slug: true } },
      farm: { select: { id: true, name: true, slug: true } },
    },
  });

  return NextResponse.json({ reviews });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MODERATE_REVIEWS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      reviewId?: string;
      status?: ReviewStatus;
      moderationNote?: string;
    };
    if (!body.reviewId || !body.status) {
      return NextResponse.json({ error: "reviewId and status required" }, { status: 400 });
    }

    const updated = await prisma.review.update({
      where: { id: body.reviewId },
      data: {
        status: body.status,
        moderationNote: body.moderationNote || null,
      },
    });

    await syncRatings(updated.productId, updated.farmId);
    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: `REVIEW_${body.status}`,
      entityType: "Review",
      entityId: updated.id,
      metadata: { moderationNote: body.moderationNote },
      req,
    });

    return NextResponse.json({ review: updated });
  } catch (err) {
    console.error("Admin review PATCH error:", err);
    return NextResponse.json({ error: "Failed to moderate review" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MODERATE_REVIEWS);
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Review id required" }, { status: 400 });

  const existing = await prisma.review.delete({ where: { id } });
  await syncRatings(existing.productId, existing.farmId);
  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    action: "REVIEW_DELETED",
    entityType: "Review",
    entityId: id,
    req,
  });

  return NextResponse.json({ message: "Review deleted" });
}
