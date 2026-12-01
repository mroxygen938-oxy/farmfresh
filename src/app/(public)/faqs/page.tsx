import React from "react";
import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { getDeliveryAreasList } from "@/lib/marketplace/queries";
import { FaqsClient } from "@/components/marketplace/faqs-client";

export const metadata: Metadata = {
  title: "FAQs & Delivery Guidelines",
  description: "Explore FarmFresh delivery zones, shipping thresholds, cold-chain SLAs, and frequently asked questions.",
};

export const dynamic = "force-dynamic";

export default async function FaqsPage() {
  const [faqs, deliveryAreas] = await Promise.all([
    prisma.fAQ.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    getDeliveryAreasList(),
  ]);

  return <FaqsClient faqs={faqs} deliveryAreas={deliveryAreas} />;
}
