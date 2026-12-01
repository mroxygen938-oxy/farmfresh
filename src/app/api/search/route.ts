import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (q.length < 1) {
    return NextResponse.json({ products: [], farms: [], categories: [], recipes: [] });
  }

  const [products, farms, categories, recipes] = await Promise.all([
    prisma.product.findMany({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        farm: { isActive: true, isVerified: true, deletedAt: null },
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { shortDescription: { contains: q, mode: "insensitive" } },
          { originDistrict: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 6,
      include: {
        farm: { select: { name: true, slug: true } },
        images: { where: { isPrimary: true }, take: 1 },
      },
    }),
    prisma.farm.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        isVerified: true,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { district: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 4,
      select: { id: true, name: true, slug: true, district: true },
    }),
    prisma.category.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        name: { contains: q, mode: "insensitive" },
      },
      take: 4,
      select: { id: true, name: true, slug: true },
    }),
    prisma.recipe.findMany({
      where: {
        isPublished: true,
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 4,
      select: { id: true, title: true, slug: true },
    }),
  ]);

  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: Number(p.price),
      farmName: p.farm.name,
      image: p.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
    })),
    farms,
    categories,
    recipes,
  });
}
