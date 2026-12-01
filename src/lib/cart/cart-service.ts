import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import type { CartItemView } from "@/components/providers/app-providers";

const GUEST_CART_COOKIE = "ff_guest_cart";

export interface GuestCartEntry {
  id: string;
  productId: string;
  variantId?: string | null;
  quantity: number;
  savedForLater?: boolean;
  farmNote?: string | null;
}

export async function readGuestCart(): Promise<GuestCartEntry[]> {
  try {
    const store = await cookies();
    const raw = store.get(GUEST_CART_COOKIE)?.value;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeGuestCart(entries: GuestCartEntry[]) {
  const store = await cookies();
  store.set(GUEST_CART_COOKIE, JSON.stringify(entries), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function getOrCreateCustomerCart(userId: string) {
  let customer = await prisma.customer.findUnique({ where: { userId } });
  if (!customer) {
    customer = await prisma.customer.create({ data: { userId } });
  }
  let cart = await prisma.cart.findUnique({ where: { customerId: customer.id } });
  if (!cart) {
    cart = await prisma.cart.create({ data: { customerId: customer.id } });
  }
  return { customer, cart };
}

export async function mergeGuestCartIntoUser(userId: string) {
  const guestEntries = await readGuestCart();
  if (guestEntries.length === 0) return;

  const { cart } = await getOrCreateCustomerCart(userId);
  for (const entry of guestEntries) {
    const existing = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: entry.productId,
        variantId: entry.variantId ?? null,
      },
    });
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + entry.quantity },
      });
    } else {
      const prod = await prisma.product.findUnique({
        where: { id: entry.productId },
        select: { id: true, status: true, deletedAt: true },
      });
      if (prod && prod.status === "ACTIVE" && !prod.deletedAt) {
        await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: entry.productId,
            variantId: entry.variantId ?? null,
            quantity: entry.quantity,
            savedForLater: Boolean(entry.savedForLater),
            farmNote: entry.farmNote ?? null,
          },
        });
      }
    }
  }
  await writeGuestCart([]);
}

export async function hydrateCartItems(): Promise<{
  items: CartItemView[];
  wishlistProductIds: string[];
  couponCode: string | null;
}> {
  const user = await getSessionUser();

  if (user) {
    await mergeGuestCartIntoUser(user.id);
    const { customer, cart } = await getOrCreateCustomerCart(user.id);

    const [dbItems, coupon, wishlist] = await Promise.all([
      prisma.cartItem.findMany({
        where: { cartId: cart.id },
        orderBy: { createdAt: "asc" },
        include: {
          variant: true,
          product: {
            include: {
              inventory: true,
              images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
              farm: {
                include: {
                  farmer: { include: { user: { select: { name: true } } } },
                },
              },
            },
          },
        },
      }),
      cart.couponId
        ? prisma.coupon.findUnique({ where: { id: cart.couponId }, select: { code: true } })
        : Promise.resolve(null),
      prisma.wishlist.findUnique({
        where: { customerId: customer.id },
        include: { items: { select: { productId: true } } },
      }),
    ]);

    const items: CartItemView[] = dbItems
      .filter((ci) => !ci.product.deletedAt && ci.product.status === "ACTIVE")
      .map((ci) => {
        const unitPrice = ci.variant ? Number(ci.variant.price) : Number(ci.product.price);
        const unitLabel = ci.variant ? ci.variant.unitLabel : ci.product.unitWeightLabel;
        const stockAvailable = ci.variant
          ? ci.variant.stockQty
          : Math.max(0, (ci.product.inventory?.stockQuantity ?? 0) - (ci.product.inventory?.reservedQuantity ?? 0));

        return {
          id: ci.id,
          productId: ci.productId,
          variantId: ci.variantId,
          productName: ci.product.name,
          productSlug: ci.product.slug,
          imageUrl: ci.product.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
          unitLabel,
          unitPrice,
          quantity: ci.quantity,
          stockAvailable,
          savedForLater: ci.savedForLater,
          farmNote: ci.farmNote,
          harvestTimeLabel: ci.product.harvestTimeLabel,
          farm: {
            id: ci.product.farm.id,
            name: ci.product.farm.name,
            slug: ci.product.farm.slug,
            district: ci.product.farm.district,
            distanceKm: Number(ci.product.farm.distanceKm),
            baseDeliveryFee: Number(ci.product.farm.baseDeliveryFee),
            freeDeliveryMinOrder: Number(ci.product.farm.freeDeliveryMinOrder),
            farmerName: ci.product.farm.farmer.user.name,
          },
        };
      });

    return {
      items,
      wishlistProductIds: wishlist?.items.map((w) => w.productId) ?? [],
      couponCode: coupon?.code ?? null,
    };
  }

  // Guest cookie cart hydration
  const guestEntries = await readGuestCart();
  if (guestEntries.length === 0) {
    return { items: [], wishlistProductIds: [], couponCode: null };
  }

  const products = await prisma.product.findMany({
    where: {
      id: { in: guestEntries.map((g) => g.productId) },
      deletedAt: null,
      status: "ACTIVE",
    },
    include: {
      variants: true,
      inventory: true,
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
      farm: {
        include: { farmer: { include: { user: { select: { name: true } } } } },
      },
    },
  });

  const prodMap = new Map(products.map((p) => [p.id, p]));
  const items: CartItemView[] = [];
  for (const entry of guestEntries) {
    const product = prodMap.get(entry.productId);
    if (!product) continue;
    const variant = entry.variantId
      ? product.variants.find((v) => v.id === entry.variantId) ?? null
      : null;
    const unitPrice = variant ? Number(variant.price) : Number(product.price);
    const unitLabel = variant ? variant.unitLabel : product.unitWeightLabel;
    const stockAvailable = variant
      ? variant.stockQty
      : Math.max(0, (product.inventory?.stockQuantity ?? 0) - (product.inventory?.reservedQuantity ?? 0));

    items.push({
      id: entry.id,
      productId: product.id,
      variantId: entry.variantId ?? null,
      productName: product.name,
      productSlug: product.slug,
      imageUrl: product.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
      unitLabel,
      unitPrice,
      quantity: entry.quantity,
      stockAvailable,
      savedForLater: Boolean(entry.savedForLater),
      farmNote: entry.farmNote ?? null,
      harvestTimeLabel: product.harvestTimeLabel,
      farm: {
        id: product.farm.id,
        name: product.farm.name,
        slug: product.farm.slug,
        district: product.farm.district,
        distanceKm: Number(product.farm.distanceKm),
        baseDeliveryFee: Number(product.farm.baseDeliveryFee),
        freeDeliveryMinOrder: Number(product.farm.freeDeliveryMinOrder),
        farmerName: product.farm.farmer.user.name,
      },
    });
  }

  return { items, wishlistProductIds: [], couponCode: null };
}
