"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Sparkles, BellPlus, CheckCircle2, MapPin, Sprout } from "lucide-react";
import { toast } from "sonner";
import { cn, formatCurrency } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

export interface SeasonalHarvestItemView {
  id: string;
  varietyName: string;
  produceType: string;
  seasonName: string;
  status: string;
  brixIndex: number | null;
  activeMonths: number[];
  peakMonths: number[];
  projectedYieldKg: number | null;
  reservedCount: number;
  terroirNote: string | null;
  imageUrl: string | null;
  farm: { id: string; name: string; slug: string; district: string };
  product: { id: string; slug: string; price: number; unitWeightLabel: string } | null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SEASONS = ["All", "Spring", "Summer", "Monsoon", "Autumn", "Winter"];
const TYPES = ["All", "Fruit", "Vegetable", "Honey & Natural"];

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  AVAILABLE_NOW: { label: "Available Now", cls: "bg-secondary-container text-on-secondary-container" },
  IN_3_7_DAYS: { label: "Ready in 3–7 Days", cls: "bg-amber-100 text-amber-900" },
  PRE_ORDER_OPEN: { label: "Pre-Order Open", cls: "bg-primary/15 text-primary" },
  LATE_SEASON: { label: "Late Harvest", cls: "bg-orange-100 text-orange-900" },
  OFF_SEASON: { label: "Resting Soil", cls: "bg-surface-container text-on-surface-variant" },
};

export function HarvestCalendarClient({ initialItems }: { initialItems: SeasonalHarvestItemView[] }) {
  const { currency } = useApp();
  const [items, setItems] = useState(initialItems);
  const [season, setSeason] = useState("All");
  const [produceType, setProduceType] = useState("All");
  const [reservingId, setReservingId] = useState<string | null>(null);
  const [reservedIds, setReservedIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (season !== "All" && !item.seasonName.toLowerCase().includes(season.toLowerCase())) {
        return false;
      }
      if (produceType !== "All" && !item.produceType.toLowerCase().includes(produceType.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [items, season, produceType]);

  const handleReserve = async (harvestId: string) => {
    setReservingId(harvestId);
    try {
      const res = await fetch("/api/harvest-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ harvestId }),
      });
      const data = await res.json();
      if (res.ok) {
        setReservedIds((prev) => [...prev, harvestId]);
        setItems((prev) =>
          prev.map((x) => (x.id === harvestId ? { ...x, reservedCount: data.reservedCount } : x))
        );
        toast.success(data.message || "Priority harvest alert reserved!");
      } else {
        toast.error(data.error || "Could not save reservation");
      }
    } finally {
      setReservingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      {/* Header */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-outline-variant/30 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
              <Calendar className="w-3.5 h-3.5" />
              Botanical Ripening & Yield Matrix
            </span>
            <h1 className="font-headline-lg text-3xl sm:text-4xl font-extrabold text-on-surface">
              Seasonal Harvest & Brix Calendar
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Track monthly peak sweetness (Brix°), regional terroir ripening windows, and reserve limited seasonal yields directly with farmers.
            </p>
          </div>
          <Link
            href="/shop?seasonal=true"
            className="px-5 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold hover:bg-primary-container transition-colors shrink-0 self-start"
          >
            Shop Active Seasonal Stock →
          </Link>
        </div>

        {/* Season & Type Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-outline-variant/25">
          <div className="flex flex-wrap gap-2">
            {SEASONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeason(s)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-label-sm font-bold border transition-all",
                  season === s
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setProduceType(t)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-label-sm font-bold border transition-all",
                  produceType === t
                    ? "bg-secondary text-on-secondary border-secondary"
                    : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 12-Month Brix Sweetness & Ripening Matrix */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-outline-variant/25 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline-sm font-bold text-on-surface">
              Annual Crop Ripening Gantt Schedule
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Solid forest bar = Peak Brix harvest; soft mint = Early / Late availability window.
            </p>
          </div>
          <div className="flex items-center gap-4 text-label-sm">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-primary inline-block" /> Peak Ripeness
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-secondary-container inline-block" /> Available Window
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-label-sm font-bold text-on-surface-variant">
                <th className="py-3 px-4 w-64">Cultivar & Farm</th>
                <th className="py-3 px-2">Brix°</th>
                {MONTHS.map((m) => (
                  <th key={m} className="py-3 px-1 text-center">
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20 text-body-sm">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-surface-container-low/50">
                  <td className="py-3 px-4">
                    <p className="font-bold text-on-surface">{item.varietyName}</p>
                    <p className="text-xs text-on-surface-variant">
                      {item.farm.name} • {item.farm.district}
                    </p>
                  </td>
                  <td className="py-3 px-2 font-bold text-primary tabular-nums">
                    {item.brixIndex ? `${item.brixIndex}°` : "—"}
                  </td>
                  {MONTHS.map((_, idx) => {
                    const mNum = idx + 1;
                    const isPeak = item.peakMonths.includes(mNum);
                    const isActive = item.activeMonths.includes(mNum);
                    return (
                      <td key={mNum} className="py-3 px-1">
                        <div
                          className={cn(
                            "h-4 rounded-full mx-auto transition-all",
                            isPeak
                              ? "bg-primary w-full shadow-sm"
                              : isActive
                              ? "bg-secondary-container w-full"
                              : "bg-surface-container w-3 h-1.5 opacity-40"
                          )}
                          title={`${item.varietyName} — ${MONTHS[idx]}: ${isPeak ? "Peak Harvest" : isActive ? "Available" : "Off Season"}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Harvest Cards & Pre-Order Reservations */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => {
          const st = STATUS_STYLE[item.status] || STATUS_STYLE.AVAILABLE_NOW;
          const isReserved = reservedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/30 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="relative h-48 bg-surface-container overflow-hidden">
                  <img
                    src={item.imageUrl || "/images/stitch/img_44966fe1e653.jpg"}
                    alt={item.varietyName}
                    className="w-full h-full object-cover"
                  />
                  <span className={cn("absolute top-3 left-3 px-2.5 py-1 rounded-full text-label-sm font-bold shadow-sm", st.cls)}>
                    {st.label}
                  </span>
                  {item.brixIndex && (
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/75 text-white text-label-sm font-bold inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      {item.brixIndex}° Brix Sweetness
                    </span>
                  )}
                </div>

                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-secondary font-bold">
                    <span className="inline-flex items-center gap-1">
                      <Sprout className="w-3.5 h-3.5" />
                      {item.seasonName} • {item.produceType}
                    </span>
                    {item.projectedYieldKg && <span>Est. {item.projectedYieldKg} kg yield</span>}
                  </div>
                  <h3 className="font-headline-sm font-bold text-on-surface text-lg">{item.varietyName}</h3>
                  <Link
                    href={`/farms/${item.farm.slug}`}
                    className="inline-flex items-center gap-1 text-label-sm font-semibold text-primary hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {item.farm.name} ({item.farm.district})
                  </Link>
                  <p className="text-body-sm text-on-surface-variant">{item.terroirNote}</p>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-outline-variant/25 flex items-center justify-between gap-3">
                {item.product ? (
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="px-4 py-2 rounded-xl bg-primary text-on-primary text-label-sm font-bold hover:bg-primary-container"
                  >
                    Buy {formatCurrency(item.product.price, currency)}
                  </Link>
                ) : (
                  <span className="text-label-sm text-on-surface-variant font-medium">
                    {item.reservedCount} households waiting
                  </span>
                )}

                <button
                  type="button"
                  disabled={reservingId === item.id || isReserved}
                  onClick={() => handleReserve(item.id)}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-label-sm font-bold inline-flex items-center gap-1.5 transition-colors",
                    isReserved
                      ? "bg-secondary-container text-on-secondary-container"
                      : "bg-surface-container text-primary hover:bg-secondary-container"
                  )}
                >
                  {isReserved ? <CheckCircle2 className="w-4 h-4" /> : <BellPlus className="w-4 h-4" />}
                  {isReserved ? "Alert Reserved" : `Reserve Alert (${item.reservedCount})`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
