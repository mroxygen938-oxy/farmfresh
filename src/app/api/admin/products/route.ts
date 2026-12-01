import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { ProductStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_PRODUCTS);
  if (!auth.ok) return auth.response;

  const { searchParams } = req.nextUrl;
  const q = searchParams.get("q")?.trim();
  const status = searchParams.get("status");
  const categoryId = searchParams.get("categoryId");

  const products = await prisma.product.findMany({
    where: {
      deletedAt: null,
      ...(status ? { status: status as ProductStatus } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
              { farm: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      farm: { select: { id: true, name: true, slug: true, district: true, isVerified: true } },
      category: { select: { id: true, name: true, slug: true } },
      inventory: true,
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });

  return NextResponse.json({ products });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_PRODUCTS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      productId?: string;
      status?: ProductStatus;
      isFeatured?: boolean;
      isBestSeller?: boolean;
      isSeasonal?: boolean;
      isOrganic?: boolean;
    };

    if (!body.productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const updated = await prisma.product.update({
      where: { id: body.productId },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(typeof body.isFeatured === "boolean" ? { isFeatured: body.isFeatured } : {}),
        ...(typeof body.isBestSeller === "boolean" ? { isBestSeller: body.isBestSeller } : {}),
        ...(typeof body.isSeasonal === "boolean" ? { isSeasonal: body.isSeasonal } : {}),
        ...(typeof body.isOrganic === "boolean" ? { isOrganic: body.isOrganic } : {}),
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "ADMIN_PRODUCT_UPDATED",
      entityType: "Product",
      entityId: updated.id,
      metadata: {
        name: updated.name,
        status: updated.status,
        isFeatured: updated.isFeatured,
        isBestSeller: updated.isBestSeller,
      },
      req,
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error("Admin product PATCH error:", err);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_PRODUCTS);
    if (!auth.ok) return auth.response;

    const productId = req.nextUrl.searchParams.get("productId");
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    await prisma.product.update({
      where: { id: productId },
      data: { deletedAt: new Date(), status: ProductStatus.INACTIVE },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "ADMIN_PRODUCT_ARCHIVED",
      entityType: "Product",
      entityId: productId,
      req,
    });

    return NextResponse.json({ message: "Product archived" });
  } catch (err) {
    console.error("Admin product DELETE error:", err);
    return NextResponse.json({ error: "Failed to archive product" }, { status: 500 });
  }
}
