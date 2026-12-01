import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const staticRoutes = [
    "",
    "/shop",
    "/categories",
    "/farms",
    "/harvest-calendar",
    "/recipes",
    "/about",
    "/faqs",
    "/delivery-guidelines",
    "/contact",
    "/legal/privacy",
    "/legal/terms",
    "/legal/refund-policy",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));

  try {
    const [products, farms] = await Promise.all([
      prisma.product.findMany({
        where: { deletedAt: null, status: "ACTIVE" },
        select: { slug: true, updatedAt: true },
        take: 200,
      }),
      prisma.farm.findMany({
        where: { isVerified: true, isActive: true, deletedAt: null },
        select: { slug: true, updatedAt: true },
        take: 100,
      }),
    ]);

    return [
      ...staticRoutes,
      ...products.map((p) => ({
        url: `${baseUrl}/products/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "daily" as const,
        priority: 0.7,
      })),
      ...farms.map((f) => ({
        url: `${baseUrl}/farms/${f.slug}`,
        lastModified: f.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch {
    return staticRoutes;
  }
}
