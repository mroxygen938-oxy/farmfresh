import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { ACTIVE_PRODUCT_WHERE } from "@/lib/marketplace/queries";
import { Sprout, MapPin, ArrowRight, Microscope } from "lucide-react";

export const metadata: Metadata = {
  title: "Harvest Categories & Terroir Directory",
  description: "Explore indigenous Bangladeshi agricultural categories, botanical taxonomy, and regional terroir origins.",
};

export const dynamic = "force-dynamic";

export default async function CategoriesDirectoryPage() {
  const [categories, activeProductCount, verifiedFarmsCount] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: ACTIVE_PRODUCT_WHERE } } },
      },
    }),
    prisma.product.count({ where: ACTIVE_PRODUCT_WHERE }),
    prisma.farm.count({ where: { isVerified: true, isActive: true, deletedAt: null } }),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-10 space-y-10">
      {/* Header Banner */}
      <div className="bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
              <Microscope className="w-3.5 h-3.5" />
              Agronomic Taxonomy & Terroir Index
            </span>
            <h1 className="font-headline-lg text-3xl sm:text-4xl font-extrabold text-on-surface">
              Harvest Categories & Regional Terroir
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Browse produce classified by soil ecosystem, traditional Bengali cultivar names, and cold-chain readiness.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 bg-surface-container-low p-4 rounded-2xl border border-outline-variant/25 shrink-0">
            <div>
              <p className="font-headline-sm font-extrabold text-primary text-2xl">{categories.length}</p>
              <p className="text-label-sm text-on-surface-variant">Taxonomies</p>
            </div>
            <div>
              <p className="font-headline-sm font-extrabold text-primary text-2xl">{activeProductCount}</p>
              <p className="text-label-sm text-on-surface-variant">Active Harvests</p>
            </div>
            <div>
              <p className="font-headline-sm font-extrabold text-primary text-2xl">{verifiedFarmsCount}</p>
              <p className="text-label-sm text-on-surface-variant">Origin Hubs</p>
            </div>
          </div>
        </div>
      </div>

      {/* Category Botanical Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/shop?category=${cat.slug}`}
            className="group bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/30 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
          >
            <div>
              <div className="relative h-52 bg-surface-container overflow-hidden">
                <img
                  src={cat.imageUrl || "/images/stitch/img_4389db888475.jpg"}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {cat.terroirOrigin && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-primary text-label-sm font-bold inline-flex items-center gap-1 shadow-sm">
                    <MapPin className="w-3 h-3 text-secondary" />
                    {cat.terroirOrigin}
                  </span>
                )}
              </div>

              <div className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-headline-sm font-bold text-on-surface group-hover:text-primary">
                      {cat.name}
                    </h2>
                    {cat.bengaliName && (
                      <p className="text-label-md font-semibold text-secondary">{cat.bengaliName}</p>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-surface-container-low text-label-sm font-bold text-primary shrink-0">
                    {cat._count.products}
                  </span>
                </div>

                {cat.botanicalName && (
                  <p className="text-xs italic text-on-surface-variant font-medium">
                    Taxonomy: {cat.botanicalName}
                  </p>
                )}

                <p className="text-body-sm text-on-surface-variant line-clamp-2">
                  {cat.description || "Direct farm harvest category delivered within cold-chain standards."}
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-outline-variant/25 flex items-center justify-between text-label-md font-bold text-primary">
              <span className="inline-flex items-center gap-1.5">
                <Sprout className="w-4 h-4 text-secondary" />
                Explore Category
              </span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
