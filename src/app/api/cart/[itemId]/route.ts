import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { validateInventoryAvailability } from "@/lib/calculations";
import {
  getOrCreateCustomerCart,
  hydrateCartItems,
  readGuestCart,
  writeGuestCart,
} from "@/lib/cart/cart-service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const { itemId } = await context.params;
    const body = await req.json();
    const user = await getSessionUser();

    if (user) {
      const { cart } = await getOrCreateCustomerCart(user.id);
      const item = await prisma.cartItem.findFirst({
        where: { id: itemId, cartId: cart.id },
        include: { product: { include: { inventory: true } }, variant: true },
      });
      if (!item) {
        return NextResponse.json({ error: "Cart item not found" }, { status: 404 });
      }

      if (body.toggleSavedForLater) {
        await prisma.cartItem.update({
          where: { id: item.id },
          data: { savedForLater: !item.savedForLater },
        });
      } else if (typeof body.quantity === "number") {
        if (body.quantity <= 0) {
          await prisma.cartItem.delete({ where: { id: item.id } });
        } else {
          const stockQty = item.variant
            ? item.variant.stockQty
            : item.product.inventory?.stockQuantity ?? 0;
          const reservedQty = item.variant ? 0 : item.product.inventory?.reservedQuantity ?? 0;
          const check = validateInventoryAvailability({
            stockQuantity: stockQty,
            reservedQuantity: reservedQty,
            requestedQuantity: body.quantity,
            minOrderQty: item.product.minOrderQty,
            maxOrderQty: item.product.maxOrderQty,
          });
          if (!check.valid) {
            return NextResponse.json({ error: check.reason }, { status: 400 });
          }
          await prisma.cartItem.update({
            where: { id: item.id },
            data: { quantity: body.quantity },
          });
        }
      }
    } else {
      const entries = await readGuestCart();
      const idx = entries.findIndex((e) => e.id === itemId);
      if (idx < 0) {
        return NextResponse.json({ error: "Cart item not found" }, { status: 404 });
      }
      if (body.toggleSavedForLater) {
        entries[idx].savedForLater = !entries[idx].savedForLater;
      } else if (typeof body.quantity === "number") {
        if (body.quantity <= 0) {
          entries.splice(idx, 1);
        } else {
          entries[idx].quantity = body.quantity;
        }
      }
      await writeGuestCart(entries);
    }

    const updated = await hydrateCartItems();
    return NextResponse.json(updated);
  } catch (err) {
    console.error("Update cart item error:", err);
    return NextResponse.json({ error: "Failed to update cart item" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const { itemId } = await context.params;
    const user = await getSessionUser();

    if (user) {
      const { cart } = await getOrCreateCustomerCart(user.id);
      await prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    } else {
      const entries = await readGuestCart();
      const filtered = entries.filter((e) => e.id !== itemId);
      await writeGuestCart(filtered);
    }

    const updated = await hydrateCartItems();
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to remove item" }, { status: 500 });
  }
}
