import React from "react";
import Link from "next/link";
import { MapPin, Star, BadgeCheck } from "lucide-react";

export interface FarmCardData {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  description: string;
  district: string;
  distanceKm: number;
  bannerImage?: string | null;
  profileImage?: string | null;
  farmerName: string;
  isOrganicCertified: boolean;
  isVerified: boolean;
  averageRating: number;
  reviewCount: number;
  productCount: number;
  farmingMethods: string[];
}

export function FarmCard({ farm }: { farm: FarmCardData }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(22,101,52,0.05)] hover:shadow-md transition-all duration-300 flex flex-col justify-between border border-outline-variant/20">
      <div>
        <div className="relative h-48 bg-surface-container overflow-hidden">
          <img
            src={farm.bannerImage || "/images/stitch/img_d51cca4ab844.jpg"}
            alt={farm.name}
            className="w-full h-full object-cover"
          />
          {farm.isOrganicCertified && (
            <div className="absolute top-3 left-3 bg-surface-container-lowest/90 backdrop-blur-md px-2.5 py-1 rounded-full text-primary font-label-sm font-bold flex items-center gap-1 shadow-sm">
              <BadgeCheck className="w-3.5 h-3.5 text-secondary" />
              <span>Certified Organic</span>
            </div>
          )}
          <div className="absolute bottom-3 right-3 bg-inverse-surface/80 text-inverse-on-surface backdrop-blur-md px-2.5 py-1 rounded-full font-label-sm text-[11px] flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            <span>
              {farm.district} ({farm.distanceKm} km)
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-3 mb-2">
            <img
              src={farm.profileImage || "/images/stitch/img_9fb30ca9f284.jpg"}
              alt={farm.farmerName}
              className="w-12 h-12 rounded-full object-cover shadow-sm"
            />
            <div className="min-w-0">
              <h4 className="font-headline-sm text-label-lg font-bold text-on-surface truncate">{farm.name}</h4>
              <p className="font-body-sm text-body-sm text-on-surface-variant truncate">{farm.farmerName}</p>
            </div>
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mb-3">
            {farm.description}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-label-sm">
          <span className="flex items-center gap-1 text-primary font-bold">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            {farm.averageRating.toFixed(1)} ({farm.reviewCount})
          </span>
          <span className="text-on-surface-variant">{farm.productCount} Products</span>
        </div>
        <Link
          href={`/farms/${farm.slug}`}
          className="px-3 py-1.5 rounded-lg bg-surface-container text-primary hover:bg-secondary-container transition-colors font-label-sm font-semibold"
        >
          Storefront
        </Link>
      </div>
    </div>
  );
}
