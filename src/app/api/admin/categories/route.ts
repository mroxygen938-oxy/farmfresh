import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { slugify } from "@/lib/utils";

export async function GET() {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CATEGORIES);
  if (!auth.ok) return auth.response;

  const categories = await prisma.category.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CATEGORIES);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      name?: string;
      bengaliName?: string;
      botanicalName?: string;
      terroirOrigin?: string;
      description?: string;
      imageUrl?: string;
      iconName?: string;
      parentId?: string | null;
      sortOrder?: number;
      isFeatured?: boolean;
      isActive?: boolean;
    };

    if (!body.name || body.name.trim().length < 2) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const baseSlug = slugify(body.name);
    const existing = await prisma.category.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const category = await prisma.category.create({
      data: {
        name: body.name.trim(),
        slug,
        bengaliName: body.bengaliName || null,
        botanicalName: body.botanicalName || null,
        terroirOrigin: body.terroirOrigin || null,
        description: body.description || null,
        imageUrl: body.imageUrl || "/images/stitch/img_02.jpg",
        iconName: body.iconName || "Sprout",
        parentId: body.parentId || null,
        sortOrder: Number(body.sortOrder ?? 0),
        isFeatured: body.isFeatured ?? true,
        isActive: body.isActive ?? true,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      metadata: { name: category.name, slug: category.slug },
      req,
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    console.error("Category POST error:", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CATEGORIES);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      id?: string;
      name?: string;
      bengaliName?: string | null;
      botanicalName?: string | null;
      terroirOrigin?: string | null;
      description?: string | null;
      imageUrl?: string | null;
      sortOrder?: number;
      isFeatured?: boolean;
      isActive?: boolean;
    };

    if (!body.id) {
      return NextResponse.json({ error: "Category id is required" }, { status: 400 });
    }

    const category = await prisma.category.update({
      where: { id: body.id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(typeof body.bengaliName !== "undefined" ? { bengaliName: body.bengaliName } : {}),
        ...(typeof body.botanicalName !== "undefined" ? { botanicalName: body.botanicalName } : {}),
        ...(typeof body.terroirOrigin !== "undefined" ? { terroirOrigin: body.terroirOrigin } : {}),
        ...(typeof body.description !== "undefined" ? { description: body.description } : {}),
        ...(typeof body.imageUrl !== "undefined" ? { imageUrl: body.imageUrl } : {}),
        ...(typeof body.sortOrder === "number" ? { sortOrder: body.sortOrder } : {}),
        ...(typeof body.isFeatured === "boolean" ? { isFeatured: body.isFeatured } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: category.id,
      metadata: { name: category.name, isActive: category.isActive },
      req,
    });

    return NextResponse.json({ category });
  } catch (err) {
    console.error("Category PATCH error:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CATEGORIES);
    if (!auth.ok) return auth.response;

    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Category id is required" }, { status: 400 });

    const productCount = await prisma.product.count({ where: { categoryId: id, deletedAt: null } });
    if (productCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete category with ${productCount} active products. Archive or reassign products first.` },
        { status: 400 }
      );
    }

    await prisma.category.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "CATEGORY_DELETED",
      entityType: "Category",
      entityId: id,
      req,
    });

    return NextResponse.json({ message: "Category deleted" });
  } catch (err) {
    console.error("Category DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
