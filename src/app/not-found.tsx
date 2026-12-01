import React from "react";
import Link from "next/link";
import { Sprout, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-secondary-container text-primary flex items-center justify-center mx-auto">
          <Sprout className="w-7 h-7" />
        </div>
        <h1 className="font-headline-lg text-3xl font-extrabold text-on-surface">
          Harvest Page Not Found
        </h1>
        <p className="text-body-md text-on-surface-variant">
          The produce batch, farm storefront, or page you requested could not be found or is no longer active.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md font-bold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Homepage
          </Link>
          <Link
            href="/shop"
            className="px-5 py-2.5 rounded-xl bg-surface-container text-primary font-label-md font-bold"
          >
            Shop Produce
          </Link>
        </div>
      </div>
    </div>
  );
}
