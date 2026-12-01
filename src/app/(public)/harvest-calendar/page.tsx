import React from "react";
import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { HarvestCalendarClient } from "@/components/marketplace/harvest-calendar-client";

export const metadata: Metadata = {
  title: "Seasonal Harvest & Ripening Calendar",
  description: "Explore monthly Bangladeshi organic harvest timetables, Brix sweetness scores, and reserve seasonal crops.",
};

export const dynamic = "force-dynamic";

export default async function HarvestCalendarPage() {
  const rows = await prisma.seasonalHarvest.findMany({
    orderBy: [{ status: "asc" }, { brixIndex: "desc" }],
    include: {
      farm: { select: { id: true, name: true, slug: true, district: true } },
      product: { select: { id: true, slug: true, price: true, unitWeightLabel: true } },
    },
  });

  return (
    <HarvestCalendarClient
      initialItems={rows.map((r) => ({
        id: r.id,
        varietyName: r.varietyName,
        produceType: r.produceType,
        seasonName: r.seasonName,
        status: r.status,
        brixIndex: r.brixIndex ? Number(r.brixIndex) : null,
        activeMonths: r.activeMonths,
        peakMonths: r.peakMonths,
        projectedYieldKg: r.projectedYieldKg,
        reservedCount: r.reservedCount,
        terroirNote: r.terroirNote,
        imageUrl: r.imageUrl,
        farm: r.farm,
        product: r.product
          ? {
              id: r.product.id,
              slug: r.product.slug,
              price: Number(r.product.price),
              unitWeightLabel: r.product.unitWeightLabel,
            }
          : null,
      }))}
    />
  );
}
