import React from "react";
import { prisma } from "@/lib/db/prisma";
import {
  ACTIVE_PRODUCT_WHERE,
  getProductCardInclude,
  mapFarmToCard,
  mapProductToCard,
} from "@/lib/marketplace/queries";
import { HomeClient } from "@/components/marketplace/home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const productInclude = await getProductCardInclude();

  const [banners, categories, products, farms, recipes] = await Promise.all([
    prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      take: 8,
      include: { _count: { select: { products: { where: ACTIVE_PRODUCT_WHERE } } } },
    }),
    prisma.product.findMany({
      where: ACTIVE_PRODUCT_WHERE,
      orderBy: [{ isFeatured: "desc" }, { totalSold: "desc" }],
      take: 24,
      include: productInclude,
    }),
    prisma.farm.findMany({
      where: { isVerified: true, isActive: true, deletedAt: null },
      orderBy: [{ isFeatured: "desc" }, { averageRating: "desc" }],
      take: 6,
      include: {
        farmer: { include: { user: { select: { name: true } } } },
        _count: { select: { products: { where: { status: "ACTIVE", deletedAt: null } } } },
      },
    }),
    prisma.recipe.findMany({
      where: { isPublished: true },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
  ]);

  const heroBanner = banners.find((b) => b.placement === "HOMEPAGE_HERO") ?? null;
  const seasonalBanner = banners.find((b) => b.placement === "SEASONAL_OFFER") ?? null;

  return (
    <HomeClient
      heroBanner={heroBanner}
      seasonalBanner={seasonalBanner}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        bengaliName: c.bengaliName,
        imageUrl: c.imageUrl,
        productCount: c._count.products,
      }))}
      products={products.map((p) => ({
        ...mapProductToCard(p),
        categorySlug: p.category.slug,
        isSeasonal: p.isSeasonal,
        isBestSeller: p.isBestSeller,
      }))}
      featuredFarms={farms.map(mapFarmToCard)}
      recipes={recipes.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        category: r.category,
        subtitle: r.subtitle,
        prepTimeMinutes: r.prepTimeMinutes,
        cookTimeMinutes: r.cookTimeMinutes,
        servings: r.servings,
        imageUrl: r.imageUrl,
        bundlePrice: r.bundlePrice ? Number(r.bundlePrice) : null,
      }))}
    />
  );
}
