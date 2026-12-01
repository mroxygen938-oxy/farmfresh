"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  MapPin,
  BadgeCheck,
  Star,
  Sprout,
  LayoutGrid,
  Map as MapIcon,
  Award,
  Truck,
} from "lucide-react";
import { FarmCard, FarmCardData } from "@/components/marketplace/farm-card";
import { cn } from "@/lib/utils";

interface DirectoryFarm extends FarmCardData {
  hubName: string;
  city: string;
  cutToDoorHours: number;
  soilOrganicIndex: number;
  isFeatured: boolean;
  produceCategories: string[];
}

export function FarmDirectoryClient({ farms }: { farms: DirectoryFarm[] }) {
  const [q, setQ] = useState("");
  const [hubFilter, setHubFilter] = useState("ALL");
  const [practiceFilter, setPracticeFilter] = useState("ALL");
  const [organicOnly, setOrganicOnly] = useState(false);
  const [sort, setSort] = useState<"rating" | "distance" | "products">("rating");
  const [viewMode, setViewMode] = useState<"grid" | "hub">("grid");

  const hubs = useMemo(
    () => Array.from(new Set(farms.map((f) => f.hubName))).sort(),
    [farms]
  );

  const practices = useMemo(
    () => Array.from(new Set(farms.flatMap((f) => f.farmingMethods))).slice(0, 6),
    [farms]
  );

  const spotlightFarm = useMemo(
    () => farms.find((f) => f.isFeatured) || farms[0] || null,
    [farms]
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = farms.filter((f) => {
      if (
        query &&
        !f.name.toLowerCase().includes(query) &&
        !f.farmerName.toLowerCase().includes(query) &&
        !f.district.toLowerCase().includes(query)
      ) {
        return false;
      }
      if (hubFilter !== "ALL" && f.hubName !== hubFilter) return false;
      if (organicOnly && !f.isOrganicCertified) return false;
      if (practiceFilter !== "ALL" && !f.farmingMethods.includes(practiceFilter)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "distance") return a.distanceKm - b.distanceKm;
      if (sort === "products") return b.productCount - a.productCount;
      return b.averageRating - a.averageRating;
    });
  }, [farms, q, hubFilter, organicOnly, practiceFilter, sort]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      {/* Header + Stats Mosaic */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-outline-variant/30 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
            <Sprout className="w-3.5 h-3.5" />
            Verified Grower Directory
          </span>
          <h1 className="font-headline-lg text-3xl sm:text-4xl font-extrabold text-on-surface">
            Meet Our Partner Farms & Collectives
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Every farm undergoes soil residue screening, water testing, and cold-hub inspection before opening a digital storefront.
          </p>
        </div>

        <div className="lg:col-span-5 grid grid-cols-3 gap-3">
          <div className="bg-surface-container-low rounded-2xl p-4 text-center border border-outline-variant/20">
            <p className="font-headline-sm text-2xl font-extrabold text-primary">{farms.length}</p>
            <p className="text-label-sm text-on-surface-variant">Active Farms</p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4 text-center border border-outline-variant/20">
            <p className="font-headline-sm text-2xl font-extrabold text-primary">{hubs.length}</p>
            <p className="text-label-sm text-on-surface-variant">Cold Nodes</p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4 text-center border border-outline-variant/20">
            <p className="font-headline-sm text-2xl font-extrabold text-secondary">85%</p>
            <p className="text-label-sm text-on-surface-variant">Grower Payout</p>
          </div>
        </div>
      </div>

      {/* Spotlight Farm of the Month */}
      {spotlightFarm && (
        <div className="rounded-3xl bg-primary text-on-primary overflow-hidden shadow-lg grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 relative min-h-[240px]">
            <img
              src={spotlightFarm.bannerImage || "/images/stitch/img_1a9b3a8d0361.jpg"}
              alt={spotlightFarm.name}
              className="w-full h-full object-cover"
            />
            <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-label-sm font-bold inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              Spotlight Farm
            </span>
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-secondary-fixed text-label-sm font-bold">
                <MapPin className="w-4 h-4" />
                {spotlightFarm.district} • {spotlightFarm.distanceKm} km from Dhaka Metro
              </div>
              <h2 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-white">
                {spotlightFarm.name}
              </h2>
              <p className="text-body-md text-white/85 line-clamp-3">{spotlightFarm.description}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/15">
              <div className="flex items-center gap-5 text-label-sm text-white/90">
                <span className="flex items-center gap-1 font-bold">
                  <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                  {spotlightFarm.averageRating.toFixed(1)} ({spotlightFarm.reviewCount} reviews)
                </span>
                <span>{spotlightFarm.productCount} active harvests</span>
                <span>{spotlightFarm.soilOrganicIndex}% Soil Carbon Index</span>
              </div>
              <Link
                href={`/farms/${spotlightFarm.slug}`}
                className="px-5 py-2.5 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md font-bold hover:opacity-95"
              >
                Visit Storefront →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Search, Hub & Practice Filters */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 bg-surface-container-low rounded-xl px-3.5 py-2.5 border border-outline-variant/40">
            <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search farm name, district, or farmer..."
              className="w-full bg-transparent text-body-sm focus:outline-none"
            />
          </div>

          <select
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-body-sm"
          >
            <option value="ALL">All Cold Hubs</option>
            {hubs.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-body-sm"
          >
            <option value="rating">Highest Rated</option>
            <option value="distance">Closest to Metro</option>
            <option value="products">Most Active Produce</option>
          </select>

          <div className="flex items-center bg-surface-container-low rounded-xl p-1 border border-outline-variant/30">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-label-sm font-bold inline-flex items-center gap-1.5",
                viewMode === "grid" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant"
              )}
            >
              <LayoutGrid className="w-4 h-4" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("hub")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-label-sm font-bold inline-flex items-center gap-1.5",
                viewMode === "hub" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant"
              )}
            >
              <MapIcon className="w-4 h-4" />
              Hub Perimeter
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOrganicOnly((v) => !v)}
            className={cn(
              "px-3 py-1 rounded-full text-label-sm font-bold border transition-all inline-flex items-center gap-1",
              organicOnly
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
            )}
          >
            <BadgeCheck className="w-3.5 h-3.5" />
            Certified Organic Only
          </button>
          <button
            type="button"
            onClick={() => setPracticeFilter("ALL")}
            className={cn(
              "px-3 py-1 rounded-full text-label-sm font-bold border",
              practiceFilter === "ALL"
                ? "bg-secondary text-on-secondary border-secondary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
            )}
          >
            All Practices
          </button>
          {practices.map((pr) => (
            <button
              key={pr}
              type="button"
              onClick={() => setPracticeFilter(pr)}
              className={cn(
                "px-3 py-1 rounded-full text-label-sm font-semibold border",
                practiceFilter === pr
                  ? "bg-secondary text-on-secondary border-secondary"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
              )}
            >
              {pr}
            </button>
          ))}
        </div>
      </div>

      {/* Results View */}
      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((farm) => (
            <FarmCard key={farm.id} farm={farm} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {hubs.map((hub) => {
            const hubFarms = filtered.filter((f) => f.hubName === hub);
            if (hubFarms.length === 0) return null;
            return (
              <div
                key={hub}
                className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-primary" />
                    <h3 className="font-headline-sm font-bold text-on-surface">{hub}</h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
                    {hubFarms.length} Farms
                  </span>
                </div>
                <div className="space-y-3">
                  {hubFarms.map((hf) => (
                    <div
                      key={hf.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={hf.profileImage || "/images/stitch/img_9fb30ca9f284.jpg"}
                          alt={hf.name}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-label-md font-bold truncate">{hf.name}</p>
                          <p className="text-label-sm text-on-surface-variant">
                            {hf.district} • {hf.distanceKm} km • {hf.cutToDoorHours}h transit
                          </p>
                        </div>
                      </div>
                      <Link
                        href={`/farms/${hf.slug}`}
                        className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-label-sm font-bold shrink-0"
                      >
                        Visit
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
