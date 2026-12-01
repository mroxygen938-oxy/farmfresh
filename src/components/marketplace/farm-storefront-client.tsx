"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  MapPin,
  Star,
  Heart,
  Clock,
  ShieldCheck,
  Truck,
  Sprout,
  Droplets,
  Leaf,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { ProductCard, ProductCardData } from "@/components/marketplace/product-card";
import { cn, formatCurrency } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface StorefrontProps {
  farm: {
    id: string;
    name: string;
    slug: string;
    tagline: string | null;
    description: string;
    story: string | null;
    address: string;
    district: string;
    city: string;
    hubName: string;
    distanceKm: number;
    bannerImage: string | null;
    profileImage: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
    farmingMethods: string[];
    certifications: string[];
    isOrganicCertified: boolean;
    soilOrganicIndex: number;
    waterQualityGrade: string;
    residueTestResult: string;
    labCertReference: string | null;
    foundedYear: number | null;
    cultivatedAcres: number | null;
    deliveryRadiusKm: number;
    freeDeliveryMinOrder: number;
    baseDeliveryFee: number;
    cutToDoorHours: number;
    averageRating: number;
    reviewCount: number;
    followerCount: number;
    farmerName: string;
  };
  products: (ProductCardData & { categoryName: string; isSeasonal: boolean })[];
  upcomingHarvests: {
    id: string;
    varietyName: string;
    seasonName: string;
    status: string;
    brixIndex: number | null;
    terroirNote: string | null;
    imageUrl: string | null;
  }[];
  reviews: {
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    productName: string;
    customerName: string;
    createdAt: string;
  }[];
  initialFollowing: boolean;
  isSignedIn: boolean;
}

export function FarmStorefrontClient({
  farm,
  products,
  upcomingHarvests,
  reviews,
  initialFollowing,
  isSignedIn,
}: StorefrontProps) {
  const router = useRouter();
  const { currency } = useApp();

  const [following, setFollowing] = useState(initialFollowing);
  const [followerCount, setFollowerCount] = useState(farm.followerCount);
  const [togglingFollow, setTogglingFollow] = useState(false);
  const [activeTab, setActiveTab] = useState<"catalog" | "seasonal" | "reviews" | "logistics">("catalog");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.categoryName)))],
    [products]
  );

  const visibleProducts = useMemo(() => {
    if (categoryFilter === "All") return products;
    return products.filter((p) => p.categoryName === categoryFilter);
  }, [products, categoryFilter]);

  const handleToggleFollow = async () => {
    if (!isSignedIn) {
      toast.info("Sign in to follow farms");
      router.push(`/sign-in?callbackUrl=/farms/${farm.slug}`);
      return;
    }
    setTogglingFollow(true);
    try {
      const res = await fetch(`/api/farms/${farm.slug}/follow`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setFollowing(data.following);
        setFollowerCount(data.followerCount);
        toast.success(data.following ? `Following ${farm.name}` : `Unfollowed ${farm.name}`);
      } else {
        toast.error(data.error || "Unable to update follow state");
      }
    } finally {
      setTogglingFollow(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      {/* Banner & Overlapping Identity Card */}
      <div className="bg-surface-container-lowest rounded-3xl overflow-hidden border border-outline-variant/30 shadow-sm">
        <div className="relative h-60 sm:h-72 bg-surface-container">
          <img
            src={farm.bannerImage || "/images/stitch/img_d51cca4ab844.jpg"}
            alt={farm.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
          <div className="absolute top-4 left-4 flex flex-wrap gap-2">
            {farm.isOrganicCertified && (
              <span className="px-3 py-1 rounded-full bg-surface-container-lowest/95 text-primary text-label-sm font-bold inline-flex items-center gap-1.5 shadow-sm">
                <BadgeCheck className="w-4 h-4 text-secondary" />
                Verified Organic Grower
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-black/70 text-white text-label-sm font-semibold">
              {farm.hubName}
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8 -mt-12 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-5">
            <img
              src={farm.profileImage || "/images/stitch/img_9fb30ca9f284.jpg"}
              alt={farm.farmerName}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-4 border-surface-container-lowest shadow-lg bg-surface-container"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-on-surface">
                  {farm.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
                  Est. {farm.foundedYear || 2016}
                </span>
              </div>
              <p className="text-body-md text-on-surface-variant font-medium">
                {farm.tagline || `Led by ${farm.farmerName}`}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-label-sm text-on-surface-variant pt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  {farm.city}, {farm.district} ({farm.distanceKm} km)
                </span>
                <span className="inline-flex items-center gap-1 text-primary font-bold">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {farm.averageRating.toFixed(1)} ({farm.reviewCount} reviews)
                </span>
                <span>{followerCount} Followers</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={togglingFollow}
              onClick={handleToggleFollow}
              className={cn(
                "px-5 py-2.5 rounded-xl font-label-md font-bold inline-flex items-center gap-2 transition-colors border",
                following
                  ? "bg-secondary-container text-on-secondary-container border-secondary/30"
                  : "bg-primary text-on-primary border-primary hover:bg-primary-container"
              )}
            >
              <Heart className={cn("w-4 h-4", following && "fill-current")} />
              {following ? "Following Farm" : "Follow Farm"}
            </button>
          </div>
        </div>

        {/* 5 Quick Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant/25 border-t border-outline-variant/25 bg-surface-container-low/60">
          <div className="p-4 text-center">
            <p className="font-headline-sm font-extrabold text-primary">{products.length}</p>
            <p className="text-label-sm text-on-surface-variant">Active Produce</p>
          </div>
          <div className="p-4 text-center">
            <p className="font-headline-sm font-extrabold text-primary">{farm.cutToDoorHours} hrs</p>
            <p className="text-label-sm text-on-surface-variant">Cut-to-Kitchen Avg</p>
          </div>
          <div className="p-4 text-center">
            <p className="font-headline-sm font-extrabold text-secondary">{farm.soilOrganicIndex}%</p>
            <p className="text-label-sm text-on-surface-variant">Soil Organic Index</p>
          </div>
          <div className="p-4 text-center">
            <p className="font-headline-sm font-extrabold text-primary">{farm.cultivatedAcres || 12} Acres</p>
            <p className="text-label-sm text-on-surface-variant">Protected Land</p>
          </div>
          <div className="p-4 text-center col-span-2 sm:col-span-1">
            <p className="font-headline-sm font-extrabold text-primary">
              {formatCurrency(farm.freeDeliveryMinOrder, currency)}+
            </p>
            <p className="text-label-sm text-on-surface-variant">Free Farm Delivery</p>
          </div>
        </div>
      </div>

      {/* Story + Ecosystem Integrity Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
          <h2 className="font-headline-sm font-bold text-primary flex items-center gap-2">
            <Sprout className="w-5 h-5" />
            Farm Story & Agronomic Philosophy
          </h2>
          <p className="text-body-md text-on-surface-variant leading-relaxed">
            {farm.story || farm.description}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {farm.farmingMethods.map((m) => (
              <span
                key={m}
                className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/30 text-label-sm font-semibold text-primary"
              >
                {m}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-headline-sm font-bold text-on-surface flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-secondary" />
              Ecosystem Integrity Scorecard
            </h3>
            <span className="text-label-sm font-bold text-secondary">
              {farm.labCertReference || "LAB-VERIFIED"}
            </span>
          </div>

          <div className="space-y-3 text-body-sm">
            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span className="inline-flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-secondary" />
                  Soil Organic Carbon Density
                </span>
                <span className="text-primary font-bold">{farm.soilOrganicIndex}/100</span>
              </div>
              <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                <div className="h-full bg-secondary rounded-full" style={{ width: `${farm.soilOrganicIndex}%` }} />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Droplets className="w-4 h-4 text-primary" />
                Irrigation Water Purity
              </span>
              <span className="font-bold text-primary">{farm.waterQualityGrade}</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4 text-secondary" />
                Synthetic Pesticide Screen
              </span>
              <span className="font-bold text-secondary">{farm.residueTestResult}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Storefront Sticky Section Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3 border-b border-outline-variant/30 pb-1">
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          {[
            { key: "catalog" as const, label: `Produce Catalog (${products.length})` },
            { key: "seasonal" as const, label: `Harvest Calendar (${upcomingHarvests.length})` },
            { key: "reviews" as const, label: `Verified Reviews (${reviews.length})` },
            { key: "logistics" as const, label: "Delivery & Contact" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "pb-3 text-label-md font-bold whitespace-nowrap border-b-2 transition-colors",
                activeTab === tab.key
                  ? "border-primary text-primary"
                  : "border-transparent text-on-surface-variant hover:text-on-surface"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "catalog" && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-label-sm font-bold border",
                  categoryFilter === cat
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/40"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}

      {activeTab === "seasonal" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {upcomingHarvests.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">All farm produce is currently in steady harvest rotation.</p>
          ) : (
            upcomingHarvests.map((h) => (
              <div key={h.id} className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-2">
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
                  {h.status.replace(/_/g, " ")}
                </span>
                <h3 className="font-headline-sm font-bold text-on-surface">{h.varietyName}</h3>
                <p className="text-label-sm text-secondary font-semibold">
                  {h.seasonName} {h.brixIndex ? `• ${h.brixIndex}° Brix` : ""}
                </p>
                <p className="text-body-sm text-on-surface-variant">{h.terroirNote}</p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "reviews" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">No household reviews posted for this farm yet.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-label-md font-bold text-on-surface">{r.customerName}</p>
                    <p className="text-label-sm text-secondary font-medium">{r.productName}</p>
                  </div>
                  <div className="flex items-center text-amber-500">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                </div>
                {r.title && <p className="font-bold text-sm">{r.title}</p>}
                <p className="text-body-sm text-on-surface-variant">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "logistics" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30">
          <div className="space-y-3">
            <h3 className="font-headline-sm font-bold text-primary flex items-center gap-2">
              <Truck className="w-5 h-5" />
              Dispatch Radius & Cold Fee Structure
            </h3>
            <p className="text-body-sm text-on-surface-variant">
              This farm dispatches fresh crates through <strong>{farm.hubName}</strong> up to{" "}
              <strong>{farm.deliveryRadiusKm} km</strong> radius.
            </p>
            <div className="space-y-1 text-body-sm">
              <p>Base Farm Shipping Fee: <strong>{formatCurrency(farm.baseDeliveryFee, currency)}</strong></p>
              <p>Free Farm Delivery Threshold: <strong>{formatCurrency(farm.freeDeliveryMinOrder, currency)}</strong></p>
              <p className="inline-flex items-center gap-1.5 text-secondary font-semibold pt-1">
                <Clock className="w-4 h-4" /> Avg Cut-to-Kitchen: {farm.cutToDoorHours} hours
              </p>
            </div>
          </div>
          <div className="space-y-2 text-body-sm">
            <h3 className="font-headline-sm font-bold text-primary">Farm Location & Verification</h3>
            <p>{farm.address}</p>
            <p>{farm.city}, {farm.district}</p>
            {farm.contactEmail && <p>Grower Desk Email: {farm.contactEmail}</p>}
            {farm.contactPhone && <p>Grower Dispatch Line: {farm.contactPhone}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
