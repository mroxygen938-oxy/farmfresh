"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 text-center space-y-4 shadow-sm">
        <AlertTriangle className="w-10 h-10 text-error mx-auto" />
        <h2 className="font-headline-md font-bold text-on-surface">Something Went Wrong</h2>
        <p className="text-body-sm text-on-surface-variant">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md font-bold inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" /> Try Again
          </button>
          <Link href="/" className="px-5 py-2.5 rounded-xl border font-label-md font-bold">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
