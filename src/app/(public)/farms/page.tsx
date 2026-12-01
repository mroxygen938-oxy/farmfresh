import React from "react";
import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { mapFarmToCard } from "@/lib/marketplace/queries";
import { FarmDirectoryClient } from "@/components/marketplace/farm-directory-client";

export const metadata: Metadata = {
  title: "Farm Directory",
  description: "Explore verified sustainable partner farms across Bangladesh with cold-chain traceability.",
};

export const dynamic = "force-dynamic";

export default async function FarmsPage() {
  const farms = await prisma.farm.findMany({
    where: { isVerified: true, isActive: true, deletedAt: null },
    orderBy: [{ isFeatured: "desc" }, { averageRating: "desc" }],
    include: {
      farmer: { include: { user: { select: { name: true } } } },
      _count: { select: { products: { where: { status: "ACTIVE", deletedAt: null } } } },
    },
  });

  return (
    <FarmDirectoryClient
      farms={farms.map((f) => ({
        ...mapFarmToCard(f),
        hubName: f.hubName,
        city: f.city,
        cutToDoorHours: Number(f.cutToDoorHours),
        soilOrganicIndex: f.soilOrganicIndex,
        isFeatured: f.isFeatured,
        produceCategories: f.produceCategories,
      }))}
    />
  );
}
