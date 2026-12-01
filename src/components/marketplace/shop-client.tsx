"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  Grid2X2,
  List,
  X,
  Star,
  Sparkles,
  Check,
} from "lucide-react";
import { ProductCard, ProductCardData } from "@/components/marketplace/product-card";
import { cn, formatCurrency } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface ShopProduct extends ProductCardData {
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  farmId: string;
  isSeasonal: boolean;
  isBestSeller: boolean;
  harvestWindow: string;
  createdAt: string;
  totalSold: number;
}

interface ShopClientProps {
  products: ShopProduct[];
  categories: { id: string; name: string; slug: string }[];
  farms: { id: string; name: string; slug: string }[];
  initialFilters: {
    q: string;
    category: string;
    farm: string;
    organic: boolean;
    seasonal: boolean;
    inStock: boolean;
    harvestWindow: string;
    minPrice: string;
    maxPrice: string;
    minRating: number;
    sort: string;
    page: number;
  };
}

const ITEMS_PER_PAGE = 9;

export function ShopClient({ products, categories, farms, initialFilters }: ShopClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currency, addToCart } = useApp();

  const [q, setQ] = useState(initialFilters.q);
  const [category, setCategory] = useState(initialFilters.category);
  const [farmSlug, setFarmSlug] = useState(initialFilters.farm);
  const [organicOnly, setOrganicOnly] = useState(initialFilters.organic);
  const [seasonalOnly, setSeasonalOnly] = useState(initialFilters.seasonal);
  const [inStockOnly, setInStockOnly] = useState(initialFilters.inStock);
  const [harvestWindow, setHarvestWindow] = useState(initialFilters.harvestWindow);
  const [minPrice, setMinPrice] = useState(initialFilters.minPrice);
  const [maxPrice, setMaxPrice] = useState(initialFilters.maxPrice);
  const [minRating, setMinRating] = useState(initialFilters.minRating);
  const [sort, setSort] = useState(initialFilters.sort);
  const [page, setPage] = useState(initialFilters.page);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const syncUrl = (next: Partial<typeof initialFilters>) => {
    const merged = {
      q,
      category,
      farm: farmSlug,
      organic: organicOnly,
      seasonal: seasonalOnly,
      inStock: inStockOnly,
      harvestWindow,
      minPrice,
      maxPrice,
      minRating,
      sort,
      page: 1,
      ...next,
    };
    const params = new URLSearchParams(searchParams.toString());
    const setOrDel = (k: string, val: string | boolean | number) => {
      if (!val || val === "all" || val === 0 || val === "1") params.delete(k);
      else params.set(k, String(val));
    };
    setOrDel("q", merged.q.trim());
    setOrDel("category", merged.category);
    setOrDel("farm", merged.farm);
    if (merged.organic) params.set("organic", "true");
    else params.delete("organic");
    if (merged.seasonal) params.set("seasonal", "true");
    else params.delete("seasonal");
    if (merged.inStock) params.set("inStock", "true");
    else params.delete("inStock");
    setOrDel("harvest", merged.harvestWindow);
    setOrDel("minPrice", merged.minPrice);
    setOrDel("maxPrice", merged.maxPrice);
    if (merged.minRating > 0) params.set("rating", String(merged.minRating));
    else params.delete("rating");
    if (merged.sort && merged.sort !== "popularity") params.set("sort", merged.sort);
    else params.delete("sort");
    if (merged.page > 1) params.set("page", String(merged.page));
    else params.delete("page");

    router.replace(`/shop${params.toString() ? `?${params.toString()}` : ""}`, { scroll: false });
  };

  const resetFilters = () => {
    setQ("");
    setCategory("");
    setFarmSlug("");
    setOrganicOnly(false);
    setSeasonalOnly(false);
    setInStockOnly(false);
    setHarvestWindow("");
    setMinPrice("");
    setMaxPrice("");
    setMinRating(0);
    setSort("popularity");
    setPage(1);
    router.replace("/shop", { scroll: false });
  };

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : 0;
    const maxP = maxPrice ? Number(maxPrice) : Infinity;

    const list = products.filter((p) => {
      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !p.farm.name.toLowerCase().includes(query) &&
        !p.categoryName.toLowerCase().includes(query)
      ) {
        return false;
      }
      if (category && p.categorySlug !== category) return false;
      if (farmSlug && p.farm.slug !== farmSlug) return false;
      if (organicOnly && !p.isOrganic) return false;
      if (seasonalOnly && !p.isSeasonal) return false;
      if (inStockOnly && p.stockAvailable <= 0) return false;
      if (harvestWindow && p.harvestWindow !== harvestWindow) return false;
      if (p.price < minP || p.price > maxP) return false;
      if (minRating > 0 && p.averageRating < minRating) return false;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === "price_asc") return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === "rating") return b.averageRating - a.averageRating;
      if (sort === "discount") {
        const dA = a.compareAtPrice && a.compareAtPrice > a.price ? (a.compareAtPrice - a.price) / a.compareAtPrice : 0;
        const dB = b.compareAtPrice && b.compareAtPrice > b.price ? (b.compareAtPrice - b.price) / b.compareAtPrice : 0;
        return dB - dA;
      }
      return b.totalSold - a.totalSold;
    });
    return sorted;
  }, [
    products,
    q,
    category,
    farmSlug,
    organicOnly,
    seasonalOnly,
    inStockOnly,
    harvestWindow,
    minPrice,
    maxPrice,
    minRating,
    sort,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-6">
      {/* Discovery Header */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-label-sm font-bold uppercase tracking-wider text-secondary">
              <Sparkles className="w-3.5 h-3.5" />
              Direct Farm Produce Marketplace
            </span>
            <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-on-surface">
              Shop Fresh Harvests
            </h1>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              syncUrl({ q, page: 1 });
            }}
            className="flex items-center gap-2 bg-surface-container-low rounded-xl px-3.5 py-2 border border-outline-variant/40 w-full md:w-96"
          >
            <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search tomatoes, honey, organic greens..."
              className="w-full bg-transparent text-body-sm focus:outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  syncUrl({ q: "" });
                }}
                className="text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>

        {/* Category Quick Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              setCategory("");
              setPage(1);
              syncUrl({ category: "" });
            }}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-label-sm font-bold whitespace-nowrap border transition-all",
              !category
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
            )}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.slug);
                setPage(1);
                syncUrl({ category: c.slug });
              }}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-label-sm font-bold whitespace-nowrap border transition-all",
                category === c.slug
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Sticky Sidebar + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside
          className={cn(
            "lg:col-span-3 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm space-y-5 lg:sticky lg:top-24",
            mobileFilterOpen ? "block" : "hidden lg:block"
          )}
        >
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/25">
            <h2 className="font-headline-sm font-bold text-on-surface flex items-center gap-2 text-base">
              <SlidersHorizontal className="w-4 h-4 text-primary" />
              Filters
            </h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-label-sm font-bold text-primary hover:underline"
            >
              Reset All
            </button>
          </div>

          {/* Farm Filter */}
          <div className="space-y-1.5">
            <label className="block text-label-sm font-bold text-on-surface">Farm Origin</label>
            <select
              value={farmSlug}
              onChange={(e) => {
                setFarmSlug(e.target.value);
                setPage(1);
                syncUrl({ farm: e.target.value });
              }}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            >
              <option value="">All Verified Farms</option>
              {farms.map((f) => (
                <option key={f.id} value={f.slug}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Harvest Window */}
          <div className="space-y-1.5">
            <label className="block text-label-sm font-bold text-on-surface">Harvest Window</label>
            <select
              value={harvestWindow}
              onChange={(e) => {
                setHarvestWindow(e.target.value);
                setPage(1);
                syncUrl({ harvestWindow: e.target.value });
              }}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            >
              <option value="">Any Harvest Time</option>
              <option value="HARVESTED_TODAY">Harvested Today (Dawn)</option>
              <option value="HARVESTED_YESTERDAY">Harvested Yesterday</option>
              <option value="YEAR_ROUND">Year-Round Pantry</option>
              <option value="PRE_ORDER">Pre-Order Harvest</option>
            </select>
          </div>

          {/* Price Range */}
          <div className="space-y-2">
            <label className="block text-label-sm font-bold text-on-surface">Price Range (BDT)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Min ৳"
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Max ৳"
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-1">
            {[
              { label: "100% Certified Organic", checked: organicOnly, set: setOrganicOnly, key: "organic" },
              { label: "Peak Seasonal Crop", checked: seasonalOnly, set: setSeasonalOnly, key: "seasonal" },
              { label: "In Stock Now Only", checked: inStockOnly, set: setInStockOnly, key: "inStock" },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between cursor-pointer text-body-sm">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => {
                    item.set(e.target.checked);
                    setPage(1);
                    syncUrl({ [item.key]: e.target.checked });
                  }}
                  className="rounded border-outline-variant text-primary focus:ring-primary"
                />
              </label>
            ))}
          </div>

          {/* Rating Filter */}
          <div className="space-y-1.5">
            <label className="block text-label-sm font-bold text-on-surface">Minimum Rating</label>
            <div className="flex flex-wrap gap-1.5">
              {[0, 4, 4.5, 4.8].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setMinRating(r);
                    setPage(1);
                    syncUrl({ minRating: r });
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-label-sm font-semibold border inline-flex items-center gap-1",
                    minRating === r
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
                  )}
                >
                  {r === 0 ? "Any" : `${r}+`}
                  {r > 0 && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-5">
          {/* Toolbar */}
          <div className="bg-surface-container-lowest rounded-xl px-4 py-3 border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFilterOpen((v) => !v)}
                className="lg:hidden px-3 py-1.5 rounded-lg bg-surface-container text-primary text-label-sm font-bold inline-flex items-center gap-1.5"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters
              </button>
              <p className="text-body-sm text-on-surface-variant">
                Showing <span className="font-bold text-on-surface">{filtered.length}</span> produce items
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  syncUrl({ sort: e.target.value });
                }}
                className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm font-medium"
              >
                <option value="popularity">Sort: Popularity</option>
                <option value="newest">Sort: Newest Harvests</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
                <option value="discount">Biggest Offers</option>
              </select>

              <div className="hidden sm:flex items-center bg-surface-container-low rounded-lg p-1 border border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={cn(
                    "p-1.5 rounded-md",
                    viewMode === "grid" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant"
                  )}
                >
                  <Grid2X2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={cn(
                    "p-1.5 rounded-md",
                    viewMode === "list" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant"
                  )}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Product Grid / List */}
          {pagedProducts.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-outline-variant/30 space-y-3">
              <p className="font-headline-sm font-bold text-on-surface">No produce matched your filters</p>
              <p className="text-body-sm text-on-surface-variant">
                Try clearing price bounds or switching to all harvest categories.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md font-bold"
              >
                Clear All Filters
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {pagedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {pagedProducts.map((p) => (
                <div
                  key={p.id}
                  className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/25 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm"
                >
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <Link href={`/products/${p.slug}`} className="w-24 h-24 rounded-xl overflow-hidden shrink-0">
                      <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                    </Link>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Link href={`/farms/${p.farm.slug}`} className="text-label-sm font-bold text-secondary hover:underline">
                          {p.farm.name}
                        </Link>
                        {p.isOrganic && (
                          <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                            Organic
                          </span>
                        )}
                      </div>
                      <Link href={`/products/${p.slug}`} className="font-headline-sm font-bold text-on-surface hover:text-primary block">
                        {p.name}
                      </Link>
                      <p className="text-body-sm text-on-surface-variant line-clamp-1">
                        {p.shortDescription || p.unitWeightLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto shrink-0">
                    <div className="text-right">
                      <p className="font-headline-sm font-extrabold text-primary">
                        {formatCurrency(p.price, currency)}
                      </p>
                      <p className="text-label-sm text-on-surface-variant">{p.unitWeightLabel}</p>
                    </div>
                    <button
                      type="button"
                      disabled={p.stockAvailable <= 0}
                      onClick={() => addToCart({ productId: p.id, quantity: 1 })}
                      className="px-4 py-2 rounded-xl bg-primary text-on-primary text-label-sm font-bold hover:bg-primary-container disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      {p.stockAvailable > 0 ? "Add to Cart" : "Sold Out"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => {
                    setPage(pageNum);
                    syncUrl({ page: pageNum });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={cn(
                    "w-9 h-9 rounded-lg text-label-md font-bold border transition-colors",
                    safePage === pageNum
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface-container-lowest text-on-surface border-outline-variant/40 hover:border-primary"
                  )}
                >
                  {pageNum}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
