import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-container-low text-on-surface flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="group">
          <BrandLogo subtitle="Fresh From the Farm" />
        </Link>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-label-sm text-on-surface-variant bg-surface-container-lowest px-3 py-1 rounded-full border border-outline-variant/30">
            <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
            Direct Grower Trust Network
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-label-md font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Marketplace
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">{children}</main>
    </div>
  );
}
