"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Sprout,
  Truck,
  ShieldCheck,
  Award,
  Clock,
  ArrowRight,
  Star,
  Sparkles,
  CheckCircle2,
  ChefHat,
  Leaf,
} from "lucide-react";
import { ProductCard, ProductCardData } from "@/components/marketplace/product-card";
import { FarmCard, FarmCardData } from "@/components/marketplace/farm-card";
import { formatCurrency, cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface HomeCategory {
  id: string;
  name: string;
  slug: string;
  bengaliName: string | null;
  imageUrl: string | null;
  productCount: number;
}

interface HomeBanner {
  id: string;
  placement: string;
  badgeText: string | null;
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
}

interface HomeRecipe {
  id: string;
  title: string;
  slug: string;
  category: string;
  subtitle: string | null;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  imageUrl: string | null;
  bundlePrice: number | null;
}

interface HomeClientProps {
  heroBanner: HomeBanner | null;
  seasonalBanner: HomeBanner | null;
  categories: HomeCategory[];
  products: (ProductCardData & { categorySlug: string; isSeasonal: boolean; isBestSeller: boolean })[];
  featuredFarms: FarmCardData[];
  recipes: HomeRecipe[];
}

export function HomeClient({
  heroBanner,
  seasonalBanner,
  categories,
  products,
  featuredFarms,
  recipes,
}: HomeClientProps) {
  const router = useRouter();
  const { currency } = useApp();
  const [heroSearch, setHeroSearch] = useState("");
  const [activeTab, setActiveTab] = useState<string>("all");

  const filteredProducts = useMemo(() => {
    if (activeTab === "all") return products.slice(0, 8);
    if (activeTab === "seasonal") return products.filter((p) => p.isSeasonal).slice(0, 8);
    if (activeTab === "bestseller") return products.filter((p) => p.isBestSeller).slice(0, 8);
    return products.filter((p) => p.categorySlug === activeTab).slice(0, 8);
  }, [products, activeTab]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(heroSearch.trim() ? `/shop?q=${encodeURIComponent(heroSearch.trim())}` : "/shop");
  };

  return (
    <div className="space-y-16 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative bg-gradient-to-br from-surface-container-low via-surface to-secondary-container/25 border-b border-outline-variant/20 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-margin py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold shadow-sm">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              <span>{heroBanner?.badgeText || "DAWN HARVEST LOGISTICS ACTIVE • ZERO WAREHOUSES"}</span>
            </div>

            <h1 className="font-headline-lg sm:font-display text-3xl sm:text-5xl font-extrabold text-on-surface tracking-tight leading-[1.1]">
              {heroBanner?.title || "Fresh Harvest Delivered Straight to Your Door"}
            </h1>

            <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl leading-relaxed">
              {heroBanner?.subtitle ||
                "Connect directly with verified organic farms across Gazipur, Munshiganj, Jessore & the Sundarbans. Picked at 05:30 AM and kept crisp at 4.5°C until kitchen drop-off."}
            </p>

            {/* Hero Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row gap-2 max-w-xl bg-surface-container-lowest p-2 rounded-2xl shadow-md border border-outline-variant/30"
            >
              <div className="flex-1 flex items-center gap-2 px-3">
                <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
                <input
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search heirloom tomatoes, wild honey, farms..."
                  className="w-full py-2 bg-transparent text-body-md focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container transition-colors font-label-md font-bold whitespace-nowrap"
              >
                Explore Produce
              </button>
            </form>

            {/* Hero CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={heroBanner?.ctaHref || "/shop"}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold hover:bg-primary-container transition-colors shadow-sm"
              >
                <span>{heroBanner?.ctaLabel || "Shop Today's Harvest"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/farms"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-surface-container text-primary font-label-md font-bold hover:bg-secondary-container transition-colors"
              >
                Meet Verified Farms
              </Link>
              <Link
                href="/harvest-calendar"
                className="inline-flex items-center gap-1.5 px-4 py-3 text-label-md font-semibold text-on-surface-variant hover:text-primary"
              >
                Seasonal Calendar →
              </Link>
            </div>

            {/* Trust Stats Row */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-outline-variant/30 max-w-lg">
              <div>
                <p className="font-headline-sm font-extrabold text-primary text-xl">85%</p>
                <p className="text-label-sm text-on-surface-variant">Direct Grower Share</p>
              </div>
              <div>
                <p className="font-headline-sm font-extrabold text-primary text-xl">4.5 hrs</p>
                <p className="text-label-sm text-on-surface-variant">Avg Cut-to-Kitchen</p>
              </div>
              <div>
                <p className="font-headline-sm font-extrabold text-primary text-xl">0.00 ppm</p>
                <p className="text-label-sm text-on-surface-variant">Lab Pesticide Screen</p>
              </div>
            </div>
          </div>

          {/* Right Hero Photography Bento */}
          <div className="lg:col-span-6 grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-8 relative rounded-2xl overflow-hidden shadow-xl min-h-[340px] sm:min-h-[420px]">
              <img
                src={heroBanner?.imageUrl || "/images/stitch/img_c0cc288d5dfe.jpg"}
                alt="Fresh morning organic harvest crate"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 bg-surface-container-lowest/92 backdrop-blur-md p-3.5 rounded-xl border border-outline-variant/30 shadow-md flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                    Batch Verified • Gazipur & Munshiganj
                  </p>
                  <p className="font-headline-sm font-bold text-on-surface text-sm">
                    100% Lab-Tested Morning Harvests
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold shrink-0">
                  4.5°C Cold Van
                </span>
              </div>
            </div>

            <div className="col-span-4 flex flex-col gap-4">
              <div className="relative rounded-2xl overflow-hidden shadow-md flex-1 min-h-[160px]">
                <img
                  src="/images/stitch/img_9e1074288320.jpg"
                  alt="Seasonal Tropical Orchards"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end p-3">
                  <span className="text-white text-xs font-bold">Sun-Ripened Orchards</span>
                </div>
              </div>
              <div className="relative rounded-2xl overflow-hidden shadow-md flex-1 min-h-[160px]">
                <img
                  src="/images/stitch/img_4e42a6636414.jpg"
                  alt="Crisp Morning Leafy Greens"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end p-3">
                  <span className="text-white text-xs font-bold">Hydro-Chilled Greens</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. EXPLORE CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-margin space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-label-sm font-bold uppercase tracking-widest text-secondary">
              Botanical & Terroir Taxonomies
            </p>
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              Shop by Harvest Category
            </h2>
          </div>
          <Link href="/categories" className="text-label-md font-bold text-primary hover:underline shrink-0">
            Full Terroir Directory →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/shop?category=${cat.slug}`}
              className="group bg-surface-container-lowest rounded-2xl p-3 border border-outline-variant/25 shadow-sm hover:shadow-md hover:border-primary/40 transition-all flex flex-col items-center text-center gap-2.5"
            >
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-container">
                <img
                  src={cat.imageUrl || "/images/stitch/img_8dfc2ac67c9a.jpg"}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              </div>
              <div>
                <p className="font-label-md font-bold text-on-surface text-xs leading-tight group-hover:text-primary">
                  {cat.name}
                </p>
                {cat.bengaliName && (
                  <p className="text-[11px] text-secondary font-medium">{cat.bengaliName}</p>
                )}
                <p className="text-[10px] text-on-surface-variant mt-0.5">{cat.productCount} items</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. FRESH TODAY HARVEST PRODUCTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-margin space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-label-sm font-bold uppercase tracking-widest text-secondary">
              Live Farm Inventory
            </p>
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              Fresh Today From Verified Farms
            </h2>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {[
              { key: "all", label: "All Harvests" },
              { key: "vegetables", label: "Vegetables" },
              { key: "fruits", label: "Fruits" },
              { key: "leafy-greens", label: "Leafy Greens" },
              { key: "honey-natural-foods", label: "Honey & Gur" },
              { key: "seasonal", label: "Peak Season" },
              { key: "bestseller", label: "Best Sellers" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-label-sm font-bold whitespace-nowrap transition-all",
                  activeTab === tab.key
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="text-center pt-2">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-surface-container text-primary hover:bg-secondary-container transition-colors font-label-md font-bold"
          >
            Browse All Produce in Shop
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 4. SEASONAL OFFER BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-margin">
        <div className="relative rounded-3xl overflow-hidden bg-primary text-on-primary shadow-xl grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 p-8 sm:p-12 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-label-sm font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              {seasonalBanner?.badgeText || "SEASONAL COUPON • HARVEST10"}
            </span>
            <h2 className="font-headline-lg text-2xl sm:text-4xl font-extrabold text-white">
              {seasonalBanner?.title || "Peak Ripening Window: Wild Honey, Heirloom Produce & Nolen Gur"}
            </h2>
            <p className="text-body-md text-white/85 max-w-xl">
              {seasonalBanner?.subtitle ||
                "Apply code HARVEST10 for 10% off multi-farm baskets above ৳ 800, or ORGANIC100 for ৳ 100 flat discount above ৳ 1,200."}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={seasonalBanner?.ctaHref || "/harvest-calendar"}
                className="px-6 py-3 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md font-bold hover:opacity-95 transition-opacity"
              >
                {seasonalBanner?.ctaLabel || "View Seasonal Calendar"}
              </Link>
              <Link
                href="/shop?seasonal=true"
                className="px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-label-md font-bold transition-colors"
              >
                Shop Seasonal Exclusives
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 h-64 lg:h-full min-h-[280px]">
            <img
              src={seasonalBanner?.imageUrl || "/images/stitch/img_3e0b2f0bc8ec.jpg"}
              alt="Seasonal Harvest Showcase"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 5. MEET LOCAL FARMERS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-margin space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-label-sm font-bold uppercase tracking-widest text-secondary">
              Verified Agrarian Collectives
            </p>
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              Meet Our Local Partner Farms
            </h2>
          </div>
          <Link href="/farms" className="text-label-md font-bold text-primary hover:underline shrink-0">
            Explore Farm Directory →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredFarms.slice(0, 3).map((farm) => (
            <FarmCard key={farm.id} farm={farm} />
          ))}
        </div>
      </section>

      {/* 6. HOW FARMFRESH WORKS & GUARANTEES */}
      <section className="bg-surface-container-low py-14 border-y border-outline-variant/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-margin space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-label-sm font-bold uppercase tracking-widest text-secondary">
              Zero-Warehouse Architecture
            </span>
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              How FarmFresh Connects Soil to Table
            </h2>
            <p className="text-body-md text-on-surface-variant">
              Unlike supermarket cold-storage holding produce for 10+ days, your order triggers a dawn farm harvest.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                icon: Sprout,
                title: "Mix Across Verified Farms",
                desc: "Combine Gazipur greens, Sundarbans honey, and Tangail berries in one unified multi-vendor basket.",
              },
              {
                step: "02",
                icon: Clock,
                title: "Harvested at Sunrise",
                desc: "Growers receive morning pick manifests and harvest to order between 05:00 AM and 07:00 AM.",
              },
              {
                step: "03",
                icon: ShieldCheck,
                title: "Rapid Agri-Lab Screening",
                desc: "Digital Brix sugar checks and chemical-free spot tests ensure zero synthetic pesticides.",
              },
              {
                step: "04",
                icon: Truck,
                title: "4.5°C Cold-Chain Delivery",
                desc: "Chilled electric & insulated vans deliver directly to your doorstep with live telemetry tracking.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/25 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <span className="font-headline-sm font-extrabold text-outline/50 text-xl">{item.step}</span>
                </div>
                <h3 className="font-headline-sm font-bold text-on-surface text-base">{item.title}</h3>
                <p className="text-body-sm text-on-surface-variant leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Testimonials & Grower Story */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/25 flex flex-col sm:flex-row gap-6 items-center">
              <img
                src="/images/stitch/img_78c507c7764a.jpg"
                alt="Farmer using FarmFresh Portal"
                className="w-full sm:w-52 h-52 rounded-xl object-cover shrink-0"
              />
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1 text-label-sm font-bold text-secondary">
                  <Award className="w-4 h-4" />
                  Grower Impact Spotlight
                </span>
                <h3 className="font-headline-sm font-bold text-on-surface text-xl">
                  &ldquo;My income doubled without bazaar middlemen cutting prices.&rdquo;
                </h3>
                <p className="text-body-sm text-on-surface-variant">
                  Green Valley Organics and 120+ partner plots now receive 85% of final basket revenue directly to bKash or bank upon confirmed household delivery.
                </p>
                <Link href="/about" className="inline-flex items-center gap-1.5 text-label-md font-bold text-primary hover:underline">
                  Read Sustainability Ledger →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/25 flex flex-col justify-between space-y-4">
              <div className="flex items-center gap-1 text-amber-500">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <p className="font-body-md text-on-surface italic leading-relaxed">
                &ldquo;Ordering heirloom tomatoes from Gazipur and raw Khalisi honey in the same checkout saved me four market trips. The spinach still smells like morning dew.&rdquo;
              </p>
              <div className="flex items-center gap-3 pt-2 border-t border-outline-variant/20">
                <img
                  src="/images/stitch/img_3165e417628b.jpg"
                  alt="Dr. Nafisa Haque"
                  className="w-11 h-11 rounded-full object-cover"
                />
                <div>
                  <p className="font-label-md font-bold text-on-surface">Dr. Nafisa Haque</p>
                  <p className="text-label-sm text-on-surface-variant">Culinary Nutritionist • Gulshan 2</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. RECIPES & BECOME A SELLER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-margin space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-label-sm font-bold uppercase tracking-widest text-secondary">
              Seasonal Kitchen Pairings
            </p>
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              Recipes From Tonight&apos;s Harvest
            </h2>
          </div>
          <Link href="/recipes" className="text-label-md font-bold text-primary hover:underline">
            Explore Recipes →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {recipes.slice(0, 3).map((recipe) => (
            <Link
              key={recipe.id}
              href={`/recipes#${recipe.slug}`}
              className="group bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/25 shadow-sm hover:shadow-md transition-all"
            >
              <div className="h-48 overflow-hidden relative bg-surface-container">
                <img
                  src={recipe.imageUrl || "/images/stitch/img_9ae9c6103b1a.jpg"}
                  alt={recipe.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 text-primary text-label-sm font-bold flex items-center gap-1">
                  <ChefHat className="w-3.5 h-3.5" />
                  {recipe.prepTimeMinutes + recipe.cookTimeMinutes} mins
                </span>
              </div>
              <div className="p-4 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                  {recipe.category}
                </span>
                <h3 className="font-headline-sm font-bold text-on-surface group-hover:text-primary line-clamp-1">
                  {recipe.title}
                </h3>
                <p className="text-body-sm text-on-surface-variant line-clamp-2">
                  {recipe.subtitle || "Paired with fresh heirloom ingredients."}
                </p>
                {recipe.bundlePrice && (
                  <p className="text-label-sm font-bold text-primary pt-1">
                    One-Click Ingredient Bundle: {formatCurrency(recipe.bundlePrice, currency)}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>

        {/* Grower CTA Banner */}
        <div className="rounded-3xl bg-gradient-to-r from-surface-container to-secondary-container/45 border border-outline-variant/30 p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-label-sm font-bold text-primary uppercase tracking-wider">
              <Leaf className="w-4 h-4 text-secondary" />
              Grower Partnership Program
            </span>
            <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
              Grow organic crops, keep 85% revenue, and let our cold chain handle delivery.
            </h3>
            <p className="text-body-sm text-on-surface-variant">
              Apply in 3 minutes with your farm documents to launch your verified digital storefront.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/farmer/register"
              className="px-6 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold hover:bg-primary-container transition-colors shadow-sm inline-flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Become a Verified Grower
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
