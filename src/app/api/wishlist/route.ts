import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ wishlistProductIds: [], items: [] });
  }

  let customer = await prisma.customer.findUnique({ where: { userId: user.id } });
  if (!customer) {
    customer = await prisma.customer.create({ data: { userId: user.id } });
  }

  const wishlist = await prisma.wishlist.findUnique({
    where: { customerId: customer.id },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: { orderBy: [{ isPrimary: "desc" }], take: 1 },
              farm: { select: { name: true, slug: true, district: true } },
              inventory: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({
    wishlistProductIds: wishlist?.items.map((i) => i.productId) ?? [],
    items: wishlist?.items ?? [],
  });
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in to manage your wishlist" }, { status: 401 });
    }

    const { productId } = (await req.json()) as { productId?: string };
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    let customer = await prisma.customer.findUnique({ where: { userId: user.id } });
    if (!customer) {
      customer = await prisma.customer.create({ data: { userId: user.id } });
    }
    let wishlist = await prisma.wishlist.findUnique({ where: { customerId: customer.id } });
    if (!wishlist) {
      wishlist = await prisma.wishlist.create({ data: { customerId: customer.id } });
    }

    const existing = await prisma.wishlistItem.findUnique({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
    });

    let added = false;
    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
    } else {
      await prisma.wishlistItem.create({
        data: { wishlistId: wishlist.id, productId },
      });
      added = true;
    }

    const all = await prisma.wishlistItem.findMany({
      where: { wishlistId: wishlist.id },
      select: { productId: true },
    });

    return NextResponse.json({
      added,
      wishlistProductIds: all.map((w) => w.productId),
    });
  } catch {
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
