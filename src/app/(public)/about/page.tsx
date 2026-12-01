import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { Sprout, ShieldCheck, ThermometerSnowflake, Coins, CheckCircle2, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "About Us & Sustainability Mission",
  description: "Discover how FarmFresh eliminates warehouse bottlenecks and returns 85% of value directly to Bangladeshi growers.",
};

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [cmsPage, farmCount, orderCount] = await Promise.all([
    prisma.cMSPage.findUnique({ where: { slug: "about" } }),
    prisma.farm.count({ where: { isVerified: true, deletedAt: null } }),
    prisma.order.count(),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-10 space-y-14">
      {/* Hero */}
      <section className="rounded-3xl overflow-hidden bg-surface-container-lowest border border-outline-variant/30 shadow-sm grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-8 sm:p-12 space-y-5 flex flex-col justify-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold w-fit">
            <Sprout className="w-3.5 h-3.5" />
            Living Soil Charter & Mission
          </span>
          <h1 className="font-headline-lg text-3xl sm:text-5xl font-extrabold text-on-surface leading-tight">
            {cmsPage?.title || "Rebuilding Trust Between Bangladeshi Farms and Kitchens"}
          </h1>
          <p className="text-body-lg text-on-surface-variant leading-relaxed">
            {cmsPage?.subtitle ||
              "Fresh From the Farm. Delivered to You. Every order finances regenerative soil practices, chemical-free farming, and dignified rural farmer livelihoods."}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/farms"
              className="px-6 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold inline-flex items-center gap-2"
            >
              Meet Partner Farms ({farmCount})
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/farmer/register"
              className="px-5 py-3 rounded-xl bg-surface-container text-primary font-label-md font-bold"
            >
              Apply as a Grower
            </Link>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[300px] relative">
          <img
            src={cmsPage?.heroImage || "/images/stitch/img_061b7d5d5bc7.jpg"}
            alt="Bangladeshi organic farmer at sunrise"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Comparison: Traditional vs FarmFresh */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-surface-container-low rounded-2xl p-6 sm:p-8 border border-outline-variant/30 space-y-4">
          <span className="text-label-sm font-bold uppercase tracking-wider text-on-surface-variant">
            Conventional Mandi & Supermarket Chain
          </span>
          <h2 className="font-headline-sm font-bold text-on-surface text-xl">Why Traditional Produce Loses Nutrition</h2>
          <ul className="space-y-3 text-body-sm text-on-surface-variant">
            <li>• 4 to 6 intermediaries take 55%+ margin before farmers get paid.</li>
            <li>• Produce sits in uncalibrated trucks and ambient storage for 5–10 days.</li>
            <li>• Chemical ripening agents and synthetic preservatives mask age.</li>
            <li>• Zero plot origin visibility or laboratory residue verification.</li>
          </ul>
        </div>

        <div className="bg-primary text-on-primary rounded-2xl p-6 sm:p-8 shadow-md space-y-4">
          <span className="text-label-sm font-bold uppercase tracking-wider text-secondary-fixed">
            FarmFresh Direct Architecture
          </span>
          <h2 className="font-headline-sm font-bold text-white text-xl">Sunrise Harvest to Kitchen in Hours</h2>
          <ul className="space-y-3 text-body-sm text-white/90">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
              <span>85% of crop subtotal settles directly into verified grower wallets.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
              <span>Picked after morning customer manifests close — zero idle warehouse storage.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
              <span>4.5°C calibrated cold crates from Gazipur, Tangail & Sundarbans nodes.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
              <span>Brix sugar sweetness and 0.00 ppm chemical residue accountability ({orderCount}+ orders served).</span>
            </li>
          </ul>
        </div>
      </section>

      {/* 4 Sustainability Pillars */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          {
            icon: Coins,
            title: "85% Direct Farm Payout",
            desc: "Transparent automated commission ledger releases grower payouts upon verified delivery.",
          },
          {
            icon: ShieldCheck,
            title: "Lab-Tested Clean Soil",
            desc: "Agronomy QA verifies water grade, soil carbon density, and pesticide-free harvests.",
          },
          {
            icon: ThermometerSnowflake,
            title: "Zero-Plastic Eco Crates",
            desc: "Reusable chilled crates reduce household plastic packaging waste by over 80%.",
          },
          {
            icon: Sprout,
            title: "Heirloom Biodiversity",
            desc: "We fund indigenous seeds like Dinajpur Black Rice, Sylhet Satkora & Sundarbans Honey.",
          },
        ].map((p) => (
          <div key={p.title} className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/25 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <p.icon className="w-5 h-5" />
            </div>
            <h3 className="font-headline-sm font-bold text-on-surface text-base">{p.title}</h3>
            <p className="text-body-sm text-on-surface-variant">{p.desc}</p>
          </div>
        ))}
      </section>

      {/* Editorial Team / Voices */}
      <section className="space-y-6">
        <h2 className="font-headline-md font-bold text-on-surface">People Stewardship Behind Every Crate</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              img: "/images/stitch/img_b41a45807c7c.jpg",
              name: "Dr. Farhana Yasmin",
              role: "Chief Agronomist & QA",
              note: "Leads soil organic carbon audits, residue testing, and farmer organic transitions.",
            },
            {
              img: "/images/stitch/img_1f3ae160dc3e.jpg",
              name: "Tariqul Islam",
              role: "Master Grower Representative",
              note: "Founder of Green Valley Organics, pioneering vermicompost heirloom beds in Gazipur.",
            },
            {
              img: "/images/stitch/img_4165aa778df1.jpg",
              name: "Sabera Chowdhury",
              role: "Cold-Chain Logistics Director",
              note: "Oversees 4.5°C insulated van telemetry connecting rural hubs to Dhaka kitchens.",
            },
          ].map((person) => (
            <div key={person.name} className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/30 shadow-sm">
              <img src={person.img} alt={person.name} className="w-full h-56 object-cover" />
              <div className="p-5 space-y-1.5">
                <h3 className="font-headline-sm font-bold text-on-surface">{person.name}</h3>
                <p className="text-label-sm font-bold text-secondary">{person.role}</p>
                <p className="text-body-sm text-on-surface-variant">{person.note}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
