"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ChevronDown, Truck, ShieldCheck, Clock, ArrowRight } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

interface AreaItem {
  id: string;
  zoneCode: string;
  name: string;
  district: string;
  areas: string[];
  baseFee: number;
  freeThreshold: number;
  estimatedHours: string;
  morningSlotLabel: string | null;
  afternoonSlotLabel: string | null;
}

export function FaqsClient({ faqs, deliveryAreas }: { faqs: FaqItem[]; deliveryAreas: AreaItem[] }) {
  const { currency } = useApp();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(faqs.map((f) => f.category)))],
    [faqs]
  );

  const filteredFaqs = useMemo(() => {
    const query = q.trim().toLowerCase();
    return faqs.filter((f) => {
      if (category !== "All" && f.category !== category) return false;
      if (query && !f.question.toLowerCase().includes(query) && !f.answer.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [faqs, q, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-10 space-y-12">
      {/* Header */}
      <div className="bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Customer Care & Cold-Chain SLAs
            </span>
            <h1 className="font-headline-lg text-3xl sm:text-4xl font-extrabold text-on-surface">
              FAQs & Delivery Guidelines
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Everything you need to know about sunrise farm picking, multi-vendor delivery fees, eco-crates, and freshness guarantees.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-surface-container-low rounded-xl px-4 py-2.5 border border-outline-variant/40 w-full lg:w-80">
            <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search delivery, organic cert, refunds..."
              className="w-full bg-transparent text-body-sm focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-label-sm font-bold border",
                category === cat
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Zone Timetable */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-md font-bold text-on-surface flex items-center gap-2">
            <Truck className="w-5 h-5 text-primary" />
            Cold-Chain Delivery Zones & Timetables
          </h2>
          <Link href="/shop" className="text-label-md font-bold text-primary hover:underline">
            Shop Now →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {deliveryAreas.map((area) => (
            <div
              key={area.id}
              className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
                  {area.zoneCode}
                </span>
                <span className="text-xs font-bold text-primary inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {area.estimatedHours}
                </span>
              </div>
              <h3 className="font-headline-sm font-bold text-on-surface">{area.name}</h3>
              <p className="text-xs text-on-surface-variant">{area.areas.join(", ")}</p>
              <div className="pt-2 border-t border-outline-variant/20 space-y-1 text-xs">
                <p>
                  Base Dispatch Fee: <strong>{formatCurrency(area.baseFee, currency)}</strong>
                </p>
                <p>
                  Free Delivery Threshold: <strong className="text-secondary">{formatCurrency(area.freeThreshold, currency)}+</strong>
                </p>
                {area.morningSlotLabel && <p className="text-on-surface-variant">AM: {area.morningSlotLabel}</p>}
                {area.afternoonSlotLabel && <p className="text-on-surface-variant">PM: {area.afternoonSlotLabel}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Searchable FAQ Accordion */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-3">
          {filteredFaqs.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div
                key={faq.id}
                className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : faq.id)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-secondary block mb-1">
                      {faq.category}
                    </span>
                    <span className="font-headline-sm font-bold text-on-surface">{faq.question}</span>
                  </div>
                  <ChevronDown
                    className={cn("w-5 h-5 text-primary transition-transform shrink-0", isOpen && "rotate-180")}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-body-md text-on-surface-variant border-t border-outline-variant/20 pt-3 leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <aside className="lg:col-span-4 bg-primary text-on-primary rounded-2xl p-6 space-y-4 shadow-md">
          <h3 className="font-headline-sm font-bold text-white">Need Personalized Help?</h3>
          <p className="text-body-sm text-white/85">
            Missing an item, need bulk catering from partner farms, or want to coordinate weekly office pantry crates?
          </p>
          <Link
            href="/contact"
            className="w-full py-3 px-4 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md font-bold inline-flex items-center justify-center gap-2"
          >
            Message FarmFresh Desk
            <ArrowRight className="w-4 h-4" />
          </Link>
        </aside>
      </section>
    </div>
  );
}
