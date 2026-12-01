"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, ShoppingCart, Star, Check } from "lucide-react";
import { useApp } from "@/components/providers/app-providers";
import { formatCurrency, cn } from "@/lib/utils";

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  shortDescription?: string | null;
  price: number;
  compareAtPrice?: number | null;
  unitWeightLabel: string;
  isOrganic: boolean;
  harvestTimeLabel?: string | null;
  averageRating: number;
  reviewCount: number;
  stockAvailable: number;
  imageUrl: string;
  farm: {
    name: string;
    slug: string;
    district: string;
    distanceKm?: number;
  };
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { currency, addToCart, toggleWishlist, wishlistIds } = useApp();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const isWishlisted = wishlistIds.includes(product.id);
  const outOfStock = product.stockAvailable <= 0;

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (outOfStock || adding) return;
    setAdding(true);
    const ok = await addToCart({ productId: product.id, quantity: 1 });
    setAdding(false);
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
    }
  };

  return (
    <div className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(22,101,52,0.05)] hover:shadow-lg transition-all duration-300 flex flex-col justify-between group border border-outline-variant/20">
      <div>
        <div className="relative w-full aspect-square bg-surface-container overflow-hidden">
          <Link href={`/products/${product.slug}`} className="block w-full h-full">
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
          <div className="absolute top-3 left-3 flex flex-col gap-1 items-start">
            {outOfStock ? (
              <span className="bg-error-container text-on-error-container px-2.5 py-1 rounded-full font-label-sm font-bold shadow-sm">
                Sold Out
              </span>
            ) : product.stockAvailable <= 12 ? (
              <span className="bg-error-container text-on-error-container px-2.5 py-1 rounded-full font-label-sm font-bold flex items-center gap-1 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-error" />
                Low Stock: {product.stockAvailable} left
              </span>
            ) : (
              <span className="bg-surface-container-lowest/90 backdrop-blur-md px-2.5 py-1 rounded-full text-primary font-label-sm font-bold flex items-center gap-1 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                {product.harvestTimeLabel || "Harvested Today"}
              </span>
            )}
            {product.isOrganic && (
              <span className="bg-primary/90 text-on-primary px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase tracking-wider">
                100% Organic
              </span>
            )}
            {discountPct > 0 && (
              <span className="bg-tertiary-fixed text-on-tertiary-fixed px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold">
                -{discountPct}% OFF
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label="Save to wishlist"
            onClick={() => toggleWishlist(product.id)}
            className={cn(
              "absolute top-3 right-3 w-8 h-8 rounded-full bg-surface-container-lowest/85 backdrop-blur-md flex items-center justify-center transition-colors shadow-sm",
              isWishlisted ? "text-error" : "text-on-surface hover:text-error"
            )}
          >
            <Heart className={cn("w-4 h-4", isWishlisted && "fill-current")} />
          </button>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm mb-1 gap-2">
            <Link href={`/farms/${product.farm.slug}`} className="hover:text-primary truncate font-medium">
              {product.farm.name}
            </Link>
            <span className="flex items-center gap-0.5 text-tertiary font-semibold shrink-0">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              {product.averageRating.toFixed(1)} ({product.reviewCount})
            </span>
          </div>
          <Link href={`/products/${product.slug}`}>
            <h4 className="font-headline-sm text-label-lg font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-1">
              {product.name}
            </h4>
          </Link>
          <p className="font-body-sm text-body-sm text-on-surface-variant mt-1 line-clamp-1">
            {product.unitWeightLabel}
            {product.shortDescription ? ` • ${product.shortDescription}` : ""}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-3 flex items-center justify-between border-t border-outline-variant/20 gap-2">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
              {formatCurrency(product.price, currency)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs text-outline line-through tabular-nums">
                {formatCurrency(product.compareAtPrice, currency)}
              </span>
            )}
          </div>
          <span className="font-label-sm text-label-sm text-outline block truncate">
            / {product.unitWeightLabel}
          </span>
        </div>

        <button
          type="button"
          disabled={outOfStock || adding}
          onClick={handleAdd}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label-md text-label-md font-semibold shadow-sm transition-colors shrink-0",
            added
              ? "bg-secondary text-on-secondary"
              : outOfStock
              ? "bg-surface-container text-on-surface-variant cursor-not-allowed"
              : "bg-primary text-on-primary hover:bg-primary-container"
          )}
        >
          {added ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
          <span>{outOfStock ? "Out" : added ? "Added" : "Add"}</span>
        </button>
      </div>
    </div>
  );
}
