import React from "react";
import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const FALLBACK_POLICIES: Record<string, { title: string; subtitle: string; body: string }> = {
  privacy: {
    title: "Privacy Policy",
    subtitle: "How FarmFresh protects household delivery data and grower banking telemetry.",
    body: "FarmFresh collects only the delivery coordinates, phone OTP verification tokens, and payment settlement metadata required to dispatch perishable harvests and pay verified farmers. We never sell household purchase history to third-party advertisers.",
  },
  terms: {
    title: "Terms of Marketplace Service",
    subtitle: "Operating rules for household buyers and verified agrarian partners.",
    body: "All listed produce is harvested fresh to order by approved partner farms. Orders can be cancelled while in ORDER_PLACED or ORDER_CONFIRMED status prior to field harvest & cold packing. Unapproved grower accounts cannot list live inventory.",
  },
  "refund-policy": {
    title: "24-Hour Freshness & Refund Guarantee",
    subtitle: "Zero-hassle credit or replacement if cold-chain freshness falls short.",
    body: "If any item arrives bruised, wilted, or outside expected cold-chain quality, contact FarmFresh Support within 24 hours of doorstep handover with an order reference. Verified refunds or replacement credits are issued back promptly.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await prisma.cMSPage.findUnique({ where: { slug } });
  const fallback = FALLBACK_POLICIES[slug];
  return {
    title: page?.seoTitle || page?.title || fallback?.title || "Marketplace Policy",
  };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await prisma.cMSPage.findUnique({ where: { slug } });
  const fallback = FALLBACK_POLICIES[slug] || {
    title: "Marketplace Policy",
    subtitle: "FarmFresh Governance & Consumer Protection",
    body: "Every FarmFresh transaction operates under transparent traceability, server-side permission controls, and 85% direct farm revenue settlement.",
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-margin py-12">
      <div className="bg-surface-container-lowest rounded-3xl p-8 sm:p-10 border border-outline-variant/30 shadow-sm space-y-5">
        <span className="text-label-sm font-bold uppercase tracking-wider text-secondary">
          Governance & Legal Charter
        </span>
        <h1 className="font-headline-lg text-3xl font-extrabold text-on-surface">
          {page?.title || fallback.title}
        </h1>
        <p className="text-body-lg text-on-surface-variant">{page?.subtitle || fallback.subtitle}</p>
        <div className="pt-4 border-t border-outline-variant/25 text-body-md text-on-surface leading-relaxed whitespace-pre-line">
          {page?.content || fallback.body}
        </div>
      </div>
    </div>
  );
}
