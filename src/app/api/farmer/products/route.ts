import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { productSchema } from "@/lib/validation/schemas";
import { slugify } from "@/lib/utils";
import { InventoryMovementType, ProductStatus } from "@prisma/client";

async function requireApprovedFarmerContext() {
  const user = await getSessionUser();
  if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
    throw new Error("FORBIDDEN");
  }
  const farmer = await prisma.farmer.findUnique({
    where: { userId: user.id },
    include: { farm: true },
  });
  if (!farmer || !farmer.farm) {
    throw new Error("FARM_NOT_FOUND");
  }
  return { user, farmer, farm: farmer.farm };
}

export async function GET() {
  try {
    const { farm } = await requireApprovedFarmerContext();
    const products = await prisma.product.findMany({
      where: { farmId: farm.id, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        inventory: true,
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: true,
      },
    });
    return NextResponse.json({ products });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "FORBIDDEN" ? 403 : 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, farmer, farm } = await requireApprovedFarmerContext();

    if (farmer.status !== "APPROVED" && !farmer.allowUnapprovedSell) {
      return NextResponse.json(
        { error: "Your farm application must be approved by an administrator before listing products for sale." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid product details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const modSetting = await prisma.systemSetting.findUnique({ where: { key: "moderation_settings" } });
    const requireMod = Boolean(
      (modSetting?.value as { requireProductModeration?: boolean } | null)?.requireProductModeration
    );

    const baseSlug = slugify(d.name);
    const slug = `${baseSlug}-${Date.now().toString().slice(-5)}`;
    const initialStatus: ProductStatus =
      d.status === "DRAFT"
        ? ProductStatus.DRAFT
        : requireMod
        ? ProductStatus.PENDING_APPROVAL
        : (d.status as ProductStatus);

    const product = await prisma.product.create({
      data: {
        farmId: farm.id,
        categoryId: d.categoryId,
        name: d.name,
        slug,
        shortDescription: d.shortDescription || null,
        description: d.description,
        price: d.price,
        compareAtPrice: d.compareAtPrice || null,
        unit: d.unit,
        unitWeightLabel: d.unitWeightLabel,
        minOrderQty: d.minOrderQty,
        maxOrderQty: d.maxOrderQty,
        status: initialStatus,
        isOrganic: d.isOrganic,
        isSeasonal: d.isSeasonal,
        harvestWindow: d.harvestWindow,
        harvestTimeLabel: d.harvestTimeLabel || "Harvested Today",
        brixIndex: d.brixIndex || null,
        originDistrict: farm.district,
        storageInstructions: d.storageInstructions || null,
        culinaryNotes: d.culinaryNotes || null,
        images: {
          create: [
            {
              url: d.imageUrl || "/images/stitch/img_e95e6bc759c5.jpg",
              alt: d.name,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
        },
        inventory: {
          create: {
            stockQuantity: d.stockQuantity,
            lowStockThreshold: d.lowStockThreshold,
            lastRestockedAt: new Date(),
            movements: {
              create: {
                type: InventoryMovementType.INITIAL_STOCK,
                quantityDelta: d.stockQuantity,
                previousQty: 0,
                newQty: d.stockQuantity,
                reason: "Created by farmer in Grower Portal",
                actorId: user.id,
              },
            },
          },
        },
      },
      include: { inventory: true, images: true, category: true },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("Farmer create product error:", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { farm } = await requireApprovedFarmerContext();
    const body = await req.json();

    if (body.toggleStatusId) {
      const existing = await prisma.product.findFirst({
        where: { id: body.toggleStatusId, farmId: farm.id, deletedAt: null },
      });
      if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });
      const nextStatus = existing.status === ProductStatus.ACTIVE ? ProductStatus.INACTIVE : ProductStatus.ACTIVE;
      const updated = await prisma.product.update({
        where: { id: existing.id },
        data: { status: nextStatus },
      });
      return NextResponse.json({ product: updated });
    }

    const parsed = productSchema.safeParse(body);
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json({ error: "Valid product ID and fields required" }, { status: 400 });
    }

    const d = parsed.data;
    const existing = await prisma.product.findFirst({
      where: { id: d.id, farmId: farm.id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Product not found or unauthorized" }, { status: 404 });
    }

    const updated = await prisma.product.update({
      where: { id: existing.id },
      data: {
        name: d.name,
        categoryId: d.categoryId,
        shortDescription: d.shortDescription || null,
        description: d.description,
        price: d.price,
        compareAtPrice: d.compareAtPrice || null,
        unit: d.unit,
        unitWeightLabel: d.unitWeightLabel,
        minOrderQty: d.minOrderQty,
        maxOrderQty: d.maxOrderQty,
        isOrganic: d.isOrganic,
        isSeasonal: d.isSeasonal,
        harvestWindow: d.harvestWindow,
        harvestTimeLabel: d.harvestTimeLabel || existing.harvestTimeLabel,
        brixIndex: d.brixIndex || null,
        storageInstructions: d.storageInstructions || null,
        culinaryNotes: d.culinaryNotes || null,
        status: d.status as ProductStatus,
      },
    });

    if (d.imageUrl) {
      await prisma.productImage.deleteMany({ where: { productId: existing.id, isPrimary: true } });
      await prisma.productImage.create({
        data: { productId: existing.id, url: d.imageUrl, alt: d.name, isPrimary: true, sortOrder: 0 },
      });
    }

    return NextResponse.json({ product: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { farm } = await requireApprovedFarmerContext();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Product id required" }, { status: 400 });

    const updated = await prisma.product.updateMany({
      where: { id, farmId: farm.id, deletedAt: null },
      data: { deletedAt: new Date(), status: ProductStatus.INACTIVE },
    });
    if (updated.count === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
