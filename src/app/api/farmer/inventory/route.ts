import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { inventoryAdjustSchema } from "@/lib/validation/schemas";
import { InventoryMovementType } from "@prisma/client";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const farmer = await prisma.farmer.findUnique({
      where: { userId: user.id },
      include: { farm: true },
    });
    if (!farmer?.farm) return NextResponse.json({ error: "Farm profile not found" }, { status: 404 });

    const body = await req.json();
    const parsed = inventoryAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid adjustment" }, { status: 400 });
    }

    const { productId, type, quantityDelta, reason } = parsed.data;
    const product = await prisma.product.findFirst({
      where: { id: productId, farmId: farmer.farm.id, deletedAt: null },
      include: { inventory: true },
    });
    if (!product || !product.inventory) {
      return NextResponse.json({ error: "Product inventory not found" }, { status: 404 });
    }

    const prev = product.inventory.stockQuantity;
    const nextQty = prev + quantityDelta;
    if (nextQty < 0) {
      return NextResponse.json({ error: "Resulting stock cannot be negative" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const inv = await tx.inventory.update({
        where: { id: product.inventory!.id },
        data: {
          stockQuantity: nextQty,
          lastRestockedAt: quantityDelta > 0 ? new Date() : undefined,
        },
      });
      await tx.inventoryMovement.create({
        data: {
          inventoryId: inv.id,
          type: type as InventoryMovementType,
          quantityDelta,
          previousQty: prev,
          newQty: nextQty,
          reason,
          actorId: user.id,
        },
      });
      return inv;
    });

    return NextResponse.json({ inventory: updated });
  } catch {
    return NextResponse.json({ error: "Failed to adjust inventory" }, { status: 500 });
  }
}
