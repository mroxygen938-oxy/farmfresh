import React from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  subtitle?: string;
  size?: "sm" | "md";
  className?: string;
}

export function BrandLogo({ subtitle, size = "md", className }: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 shrink-0", className)}>
      <img
        alt="FarmFresh Brand Logo"
        src="/images/brand/logo.png"
        className={cn(
          "w-auto object-contain rounded-lg bg-white/95 px-1 py-0.5 shadow-sm border border-outline-variant/20",
          size === "sm" ? "h-8" : "h-9 sm:h-10"
        )}
      />
      <span>
        <span
          className={cn(
            "font-headline-sm font-extrabold text-primary tracking-tight block leading-none",
            size === "sm" ? "text-sm" : "text-headline-sm"
          )}
        >
          FarmFresh
        </span>
        {subtitle && (
          <span className="block text-[10px] font-bold uppercase tracking-widest text-secondary mt-0.5">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
