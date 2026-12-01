import React from "react";
import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import {
  ACTIVE_PRODUCT_WHERE,
  getProductCardInclude,
  mapProductToCard,
} from "@/lib/marketplace/queries";
import { ShopClient } from "@/components/marketplace/shop-client";

export const metadata: Metadata = {
  title: "Shop Produce",
  description: "Filter verified farm produce by organic certification, harvest window, farm origin, and price.",
};

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const str = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : "");

  const productInclude = await getProductCardInclude();

  const [products, categories, farms] = await Promise.all([
    prisma.product.findMany({
      where: ACTIVE_PRODUCT_WHERE,
      orderBy: [{ isFeatured: "desc" }, { totalSold: "desc" }],
      include: productInclude,
    }),
    prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.farm.findMany({
      where: { isVerified: true, isActive: true, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  const mapped = products.map((p) => ({
    ...mapProductToCard(p),
    categoryId: p.category.id,
    categoryName: p.category.name,
    categorySlug: p.category.slug,
    farmId: p.farm.id,
    isSeasonal: p.isSeasonal,
    isBestSeller: p.isBestSeller,
    harvestWindow: p.harvestWindow,
    createdAt: p.createdAt.toISOString(),
    totalSold: p.totalSold,
  }));

  return (
    <ShopClient
      products={mapped}
      categories={categories}
      farms={farms}
      initialFilters={{
        q: str("q"),
        category: str("category"),
        farm: str("farm"),
        organic: str("organic") === "true",
        seasonal: str("seasonal") === "true",
        inStock: str("inStock") === "true",
        harvestWindow: str("harvest"),
        minPrice: str("minPrice"),
        maxPrice: str("maxPrice"),
        minRating: Number(str("rating") || 0),
        sort: str("sort") || "popularity",
        page: Math.max(1, Number(str("page") || 1)),
      }}
    />
  );
}
