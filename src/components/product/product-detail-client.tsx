"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  Heart,
  ShoppingCart,
  Zap,
  ShieldCheck,
  MapPin,
  Clock,
  ThermometerSnowflake,
  Minus,
  Plus,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";
import { ProductCard, ProductCardData } from "@/components/marketplace/product-card";

interface ProductVariantView {
  id: string;
  label: string;
  weightGrams: number | null;
  price: number;
  compareAtPrice: number | null;
  stockQty: number;
}

interface ReviewView {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  customerName: string;
}

interface ProductDetailProps {
  product: {
    id: string;
    name: string;
    slug: string;
    shortDescription: string | null;
    description: string;
    price: number;
    compareAtPrice: number | null;
    unitWeightLabel: string;
    minOrderQty: number;
    maxOrderQty: number;
    isOrganic: boolean;
    isSeasonal: boolean;
    harvestWindow: string;
    harvestTimeLabel: string | null;
    harvestCoordinates: string | null;
    brixIndex: number | null;
    freshnessScore: number;
    originDistrict: string | null;
    plotReference: string | null;
    storageInstructions: string | null;
    culinaryNotes: string | null;
    labCertNumber: string | null;
    averageRating: number;
    reviewCount: number;
    stockAvailable: number;
    images: { id: string; url: string; alt: string | null }[];
    variants: ProductVariantView[];
    category: { name: string; slug: string };
    farm: {
      id: string;
      name: string;
      slug: string;
      district: string;
      distanceKm: number;
      profileImage: string | null;
      farmerName: string;
      averageRating: number;
      isOrganicCertified: boolean;
      cutToDoorHours: number;
    };
  };
  reviews: ReviewView[];
  moreFromFarm: ProductCardData[];
  similarProducts: ProductCardData[];
  isSignedIn: boolean;
}

export function ProductDetailClient({
  product,
  reviews: initialReviews,
  moreFromFarm,
  similarProducts,
  isSignedIn,
}: ProductDetailProps) {
  const router = useRouter();
  const { currency, addToCart, toggleWishlist, wishlistIds } = useApp();

  const [selectedImage, setSelectedImage] = useState(
    product.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg"
  );
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantView | null>(
    product.variants[0] ?? null
  );
  const [quantity, setQuantity] = useState(product.minOrderQty || 1);
  const [activeTab, setActiveTab] = useState<"traceability" | "storage" | "culinary" | "reviews">(
    "traceability"
  );
  const [adding, setAdding] = useState(false);

  // Review state
  const [reviews, setReviews] = useState<ReviewView[]>(initialReviews);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const activePrice = selectedVariant ? selectedVariant.price : product.price;
  const activeCompare = selectedVariant ? selectedVariant.compareAtPrice : product.compareAtPrice;
  const activeStock = selectedVariant ? selectedVariant.stockQty : product.stockAvailable;
  const isWishlisted = wishlistIds.includes(product.id);
  const maxAllowed = Math.min(product.maxOrderQty || 20, Math.max(1, activeStock));

  const discountPct =
    activeCompare && activeCompare > activePrice
      ? Math.round(((activeCompare - activePrice) / activeCompare) * 100)
      : 0;

  const handleAddToCart = async (goToCheckout = false) => {
    if (activeStock <= 0) return;
    setAdding(true);
    const ok = await addToCart({
      productId: product.id,
      variantId: selectedVariant?.id ?? null,
      quantity,
    });
    setAdding(false);
    if (ok && goToCheckout) {
      router.push("/checkout");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      toast.info("Sign in as a customer to publish a review");
      router.push(`/sign-in?callbackUrl=/products/${product.slug}`);
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit review");
      } else {
        setReviews((prev) => [
          {
            id: data.review.id,
            rating: reviewRating,
            title: reviewTitle || null,
            comment: reviewComment,
            isVerifiedPurchase: data.review.isVerifiedPurchase,
            createdAt: new Date().toISOString(),
            customerName: "You",
          },
          ...prev,
        ]);
        setReviewTitle("");
        setReviewComment("");
        toast.success("Review published! Thank you for supporting transparent farming.");
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-12">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-label-sm text-on-surface-variant">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>
        <span>/</span>
        <Link href={`/shop?category=${product.category.slug}`} className="hover:text-primary">
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="text-on-surface font-semibold">{product.name}</span>
      </nav>

      {/* Main Two-Column Product Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-surface-container border border-outline-variant/30 shadow-sm">
            <img src={selectedImage} alt={product.name} className="w-full h-full object-cover" />
            <div className="absolute top-4 left-4 flex flex-col gap-1.5 items-start">
              <span className="px-3 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-primary text-label-sm font-bold shadow-sm">
                {product.harvestTimeLabel || "Harvested at Dawn"}
              </span>
              {product.isOrganic && (
                <span className="px-3 py-1 rounded-full bg-primary text-on-primary text-label-sm font-bold shadow-sm">
                  100% Certified Organic
                </span>
              )}
              {discountPct > 0 && (
                <span className="px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-label-sm font-bold">
                  Save {discountPct}%
                </span>
              )}
            </div>
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={cn(
                    "aspect-square rounded-xl overflow-hidden border-2 transition-all",
                    selectedImage === img.url ? "border-primary shadow-sm" : "border-transparent opacity-75 hover:opacity-100"
                  )}
                >
                  <img src={img.url} alt={img.alt || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info & Purchase Actions */}
        <div className="lg:col-span-6 space-y-6 bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/farms/${product.farm.slug}`}
              className="inline-flex items-center gap-2 text-label-md font-bold text-secondary hover:underline"
            >
              <MapPin className="w-4 h-4" />
              <span>
                {product.farm.name} • {product.originDistrict || product.farm.district}
              </span>
            </Link>
            <div className="flex items-center gap-1 text-label-md font-bold text-on-surface">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>{product.averageRating.toFixed(1)}</span>
              <span className="text-on-surface-variant font-normal">({reviews.length})</span>
            </div>
          </div>

          <div>
            <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-on-surface">
              {product.name}
            </h1>
            <p className="text-body-md text-on-surface-variant mt-2 leading-relaxed">
              {product.shortDescription || product.description}
            </p>
          </div>

          {/* Pricing & Stock */}
          <div className="flex items-baseline justify-between flex-wrap gap-3 pb-4 border-b border-outline-variant/25">
            <div className="flex items-baseline gap-3">
              <span className="font-headline-lg text-3xl font-extrabold text-primary tabular-nums">
                {formatCurrency(activePrice, currency)}
              </span>
              {activeCompare && activeCompare > activePrice && (
                <span className="text-body-md text-on-surface-variant line-through tabular-nums">
                  {formatCurrency(activeCompare, currency)}
                </span>
              )}
              <span className="text-label-md text-on-surface-variant">
                / {selectedVariant?.label || product.unitWeightLabel}
              </span>
            </div>

            <span
              className={cn(
                "px-3 py-1 rounded-full text-label-sm font-bold",
                activeStock > 10
                  ? "bg-secondary-container text-on-secondary-container"
                  : activeStock > 0
                  ? "bg-amber-100 text-amber-900"
                  : "bg-error-container text-on-error-container"
              )}
            >
              {activeStock > 0 ? `${activeStock} packs in fresh batch` : "Out of stock"}
            </span>
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="space-y-2">
              <p className="text-label-md font-bold text-on-surface">Select Portion / Weight</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={cn(
                      "px-4 py-2 rounded-xl border text-left transition-all",
                      selectedVariant?.id === v.id
                        ? "border-primary bg-secondary-container/25 shadow-sm"
                        : "border-outline-variant/40 bg-surface-container-low hover:border-outline"
                    )}
                  >
                    <p className="text-label-md font-bold text-on-surface">{v.label}</p>
                    <p className="text-label-sm text-primary font-semibold">
                      {formatCurrency(v.price, currency)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & CTA Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-surface-container-low border border-outline-variant/40 rounded-xl px-2 py-1.5">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(product.minOrderQty || 1, q - 1))}
                className="p-2 rounded-lg hover:bg-surface-container"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center font-label-md font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
                className="p-2 rounded-lg hover:bg-surface-container"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={activeStock <= 0 || adding}
              onClick={() => handleAddToCart(false)}
              className="flex-1 min-w-[160px] py-3.5 px-5 rounded-xl bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
              <span>{activeStock > 0 ? "Add to Basket" : "Sold Out"}</span>
            </button>

            <button
              type="button"
              disabled={activeStock <= 0 || adding}
              onClick={() => handleAddToCart(true)}
              className="py-3.5 px-5 rounded-xl bg-secondary-fixed text-on-secondary-fixed hover:opacity-90 font-label-md font-bold inline-flex items-center gap-2 transition-opacity disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              Buy Now
            </button>

            <button
              type="button"
              aria-label="Toggle wishlist"
              onClick={() => toggleWishlist(product.id)}
              className={cn(
                "p-3.5 rounded-xl border border-outline-variant/40 transition-colors",
                isWishlisted ? "bg-error-container text-error" : "bg-surface-container-low text-on-surface"
              )}
            >
              <Heart className={cn("w-5 h-5", isWishlisted && "fill-current")} />
            </button>
          </div>

          {/* Cold Chain & Quality Guarantees */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="bg-surface-container-low p-3 rounded-xl flex items-center gap-2.5">
              <ThermometerSnowflake className="w-5 h-5 text-primary shrink-0" />
              <div className="text-xs">
                <p className="font-bold">4.5°C Cold Transit</p>
                <p className="text-on-surface-variant">{product.farm.cutToDoorHours}h Avg Delivery</p>
              </div>
            </div>
            <div className="bg-surface-container-low p-3 rounded-xl flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-secondary shrink-0" />
              <div className="text-xs">
                <p className="font-bold">Freshness {product.freshnessScore}%</p>
                <p className="text-on-surface-variant">{product.labCertNumber || "Lab Verified"}</p>
              </div>
            </div>
            <div className="bg-surface-container-low p-3 rounded-xl flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-primary shrink-0" />
              <div className="text-xs">
                <p className="font-bold">{product.brixIndex ? `${product.brixIndex}° Brix` : "Peak Harvest"}</p>
                <p className="text-on-surface-variant">{product.plotReference || "Single Origin"}</p>
              </div>
            </div>
          </div>

          {/* Farm Card Mini */}
          <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/30 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={product.farm.profileImage || "/images/stitch/img_9fb30ca9f284.jpg"}
                alt={product.farm.farmerName}
                className="w-12 h-12 rounded-full object-cover"
              />
              <div>
                <p className="font-label-md font-bold text-on-surface">{product.farm.name}</p>
                <p className="text-label-sm text-on-surface-variant">
                  Led by {product.farm.farmerName} • ★ {product.farm.averageRating.toFixed(1)} ({product.farm.distanceKm} km away)
                </p>
              </div>
            </div>
            <Link
              href={`/farms/${product.farm.slug}`}
              className="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-label-sm font-bold text-primary hover:border-primary shrink-0"
            >
              Visit Farm
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Detailed Tabs */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm">
        <div className="flex overflow-x-auto no-scrollbar border-b border-outline-variant/25 px-6">
          {[
            { key: "traceability" as const, label: "Description & Traceability" },
            { key: "storage" as const, label: "Storage & Delivery" },
            { key: "culinary" as const, label: "Culinary Pairings" },
            { key: "reviews" as const, label: `Customer Reviews (${reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "px-5 py-4 text-label-md font-bold whitespace-nowrap border-b-2 transition-colors",
                activeTab === tab.key
                  ? "border-primary text-primary"
                  : "border-transparent text-on-surface-variant hover:text-on-surface"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8">
          {activeTab === "traceability" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="font-headline-sm font-bold text-on-surface">Agronomic Harvest Notes</h3>
                <p className="text-body-md text-on-surface-variant leading-relaxed">{product.description}</p>
              </div>
              <div className="bg-surface-container-low rounded-xl p-5 space-y-2.5 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Harvest Plot Reference</span>
                  <span className="font-bold">{product.plotReference || "Verified Block A"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Origin District</span>
                  <span className="font-bold">{product.originDistrict || product.farm.district}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Coordinates</span>
                  <span className="font-bold">{product.harvestCoordinates || "24.0023° N, 90.4264° E"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Lab Certificate ID</span>
                  <span className="font-bold text-secondary">{product.labCertNumber || "FF-LAB-CLEAN"}</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "storage" && (
            <div className="space-y-3 max-w-3xl">
              <h3 className="font-headline-sm font-bold text-on-surface">Post-Harvest Storage & Handling</h3>
              <p className="text-body-md text-on-surface-variant">
                {product.storageInstructions ||
                  "Keep chilled in perforated vegetable crisper at 4°C - 7°C away from ethylene-heavy fruits. Rinse gently with cool water right before culinary prep."}
              </p>
            </div>
          )}

          {activeTab === "culinary" && (
            <div className="space-y-3 max-w-3xl">
              <h3 className="font-headline-sm font-bold text-on-surface">Chef & Kitchen Suggestions</h3>
              <p className="text-body-md text-on-surface-variant">
                {product.culinaryNotes ||
                  "Ideal for fresh Bengali bhorta, stone-roasted salads, slow-simmered curries, or cold-pressed morning infusions."}
              </p>
              <Link href="/recipes" className="inline-flex text-label-md font-bold text-primary hover:underline">
                Browse Matching Harvest Recipes →
              </Link>
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                {reviews.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No reviews yet. Be the first household to share feedback!</p>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-label-md font-bold text-on-surface">{r.customerName}</span>
                          {r.isVerifiedPurchase && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verified Order
                            </span>
                          )}
                        </div>
                        <div className="flex items-center text-amber-500">
                          {Array.from({ length: r.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                      </div>
                      {r.title && <p className="font-label-md font-bold text-on-surface">{r.title}</p>}
                      <p className="text-body-sm text-on-surface-variant">{r.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleReviewSubmit} className="lg:col-span-5 bg-surface-container-low p-5 rounded-xl border border-outline-variant/30 space-y-3 h-fit">
                <h4 className="font-headline-sm font-bold text-on-surface">Write a Product Review</h4>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setReviewRating(starVal)}
                      className="p-1"
                    >
                      <Star
                        className={cn(
                          "w-5 h-5",
                          starVal <= reviewRating ? "text-amber-500 fill-amber-500" : "text-outline"
                        )}
                      />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Headline (e.g. Incredible flavor & morning crunch)"
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                />
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share freshness, packaging, and taste notes..."
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full py-2.5 rounded-lg bg-primary text-on-primary font-label-md font-bold"
                >
                  {submittingReview ? "Publishing..." : "Publish Review"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* More From This Farm */}
      {moreFromFarm.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-md font-bold text-on-surface">More From {product.farm.name}</h2>
            <Link href={`/farms/${product.farm.slug}`} className="text-label-md font-bold text-primary hover:underline">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {moreFromFarm.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Similar Produce */}
      {similarProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-headline-md font-bold text-on-surface">Similar Harvests</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {similarProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
