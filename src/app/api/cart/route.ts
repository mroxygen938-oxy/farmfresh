import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { cartAddSchema } from "@/lib/validation/schemas";
import { validateInventoryAvailability } from "@/lib/calculations";
import {
  getOrCreateCustomerCart,
  hydrateCartItems,
  readGuestCart,
  writeGuestCart,
} from "@/lib/cart/cart-service";

export async function GET() {
  const state = await hydrateCartItems();
  return NextResponse.json(state);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = cartAddSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid cart payload" },
        { status: 400 }
      );
    }

    const { productId, variantId, quantity } = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        inventory: true,
        variants: true,
        farm: { include: { farmer: true } },
      },
    });

    if (!product || product.deletedAt || product.status !== "ACTIVE") {
      return NextResponse.json({ error: "Product is unavailable" }, { status: 404 });
    }
    if (!product.farm.isActive || (!product.farm.isVerified && !product.farm.farmer.allowUnapprovedSell)) {
      return NextResponse.json({ error: "This farm is not currently active for orders" }, { status: 400 });
    }

    const variant = variantId ? product.variants.find((v) => v.id === variantId) : null;
    if (variantId && !variant) {
      return NextResponse.json({ error: "Selected variant does not exist" }, { status: 404 });
    }

    const stockQty = variant ? variant.stockQty : product.inventory?.stockQuantity ?? 0;
    const reservedQty = variant ? 0 : product.inventory?.reservedQuantity ?? 0;

    const user = await getSessionUser();
    if (user) {
      const { cart } = await getOrCreateCustomerCart(user.id);
      const existing = await prisma.cartItem.findFirst({
        where: { cartId: cart.id, productId, variantId: variantId ?? null },
      });

      const targetQty = existing && !existing.savedForLater ? existing.quantity + quantity : quantity;
      const invCheck = validateInventoryAvailability({
        stockQuantity: stockQty,
        reservedQuantity: reservedQty,
        requestedQuantity: targetQty,
        minOrderQty: product.minOrderQty,
        maxOrderQty: product.maxOrderQty,
      });

      if (!invCheck.valid) {
        return NextResponse.json({ error: invCheck.reason }, { status: 400 });
      }

      if (existing) {
        await prisma.cartItem.update({
          where: { id: existing.id },
          data: { quantity: targetQty, savedForLater: false },
        });
      } else {
        await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId,
            variantId: variantId ?? null,
            quantity: targetQty,
          },
        });
      }
    } else {
      const entries = await readGuestCart();
      const idx = entries.findIndex(
        (e) => e.productId === productId && (e.variantId ?? null) === (variantId ?? null)
      );
      const targetQty = idx >= 0 ? entries[idx].quantity + quantity : quantity;
      const invCheck = validateInventoryAvailability({
        stockQuantity: stockQty,
        reservedQuantity: reservedQty,
        requestedQuantity: targetQty,
        minOrderQty: product.minOrderQty,
        maxOrderQty: product.maxOrderQty,
      });
      if (!invCheck.valid) {
        return NextResponse.json({ error: invCheck.reason }, { status: 400 });
      }
      if (idx >= 0) {
        entries[idx].quantity = targetQty;
        entries[idx].savedForLater = false;
      } else {
        entries.push({
          id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          productId,
          variantId: variantId ?? null,
          quantity: targetQty,
          savedForLater: false,
        });
      }
      await writeGuestCart(entries);
    }

    const updated = await hydrateCartItems();
    return NextResponse.json(updated, { status: 201 });
  } catch (err) {
    console.error("Add to cart error:", err);
    return NextResponse.json({ error: "Failed to add item to basket" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { farmId, farmNote } = body as { farmId?: string; farmNote?: string };
    if (!farmId) {
      return NextResponse.json({ error: "farmId is required" }, { status: 400 });
    }
    const user = await getSessionUser();
    if (user) {
      const { cart } = await getOrCreateCustomerCart(user.id);
      await prisma.cartItem.updateMany({
        where: {
          cartId: cart.id,
          product: { farmId },
        },
        data: { farmNote: farmNote ?? null },
      });
    }
    const updated = await hydrateCartItems();
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update farm note" }, { status: 500 });
  }
}
