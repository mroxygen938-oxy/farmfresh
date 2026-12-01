"use client";

import React from "react";
import Link from "next/link";
import {
  ChevronRight,
  Snowflake,
  ShieldCheck,
  Check,
  Sprout,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type CheckoutStepNumber = 1 | 2 | 3 | 4;

const STEP_META: Record<
  CheckoutStepNumber,
  { badge: string; title: string; subtitle: string; label: string }
> = {
  1: {
    badge: "Checkout Stage 01",
    title: "Farm-Direct Cold-Chain Checkout — Household Destination",
    subtitle:
      "Confirm your chilled doorstep drop-off location, hub sector, and optional 4-digit contactless OTP verification.",
    label: "Step 1: Delivery Address",
  },
  2: {
    badge: "Multi-Vendor Protocol",
    title: "Farm-Direct Cold-Chain Checkout — Farm Dispatch Windows",
    subtitle:
      "Each regional partner farm harvests to order and dispatches independently to preserve nutritional density and prevent thermal shock.",
    label: "Step 2: Farm Dispatch Windows",
  },
  3: {
    badge: "Checkout Stage 03",
    title: "Farm-Direct Cold-Chain Checkout — Payment Method & Circular Eco-Deposit",
    subtitle:
      "Secure settlement supporting direct 85% grower payout upon harvest delivery. Choose your gateway and configure zero-waste packaging.",
    label: "Step 3: Payment & Eco-Deposit",
  },
  4: {
    badge: "Authentic Agrarian Protocol",
    title: "Farm-Direct Cold-Chain Checkout — Final Verification & Order Placement",
    subtitle:
      "Review delivery destination, farm dispatch schedule, payment method, and complete your direct harvest order.",
    label: "Step 4: Review & Place Order",
  },
};

export function CheckoutStepper({
  step,
  itemCount,
  farmCount,
  onSelectStep,
}: {
  step: CheckoutStepNumber;
  itemCount: number;
  farmCount: number;
  onSelectStep: (next: CheckoutStepNumber) => void;
}) {
  const meta = STEP_META[step];

  return (
    <div className="space-y-6">
      {/* Live Cold-Chain Telemetry Bar matching Stitch pagesnew */}
      <div className="bg-surface-container-low rounded-2xl px-4 py-2.5 border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary text-on-primary font-bold uppercase tracking-wider text-[10px]">
            <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse" />
            Direct Farm Sourcing
          </span>
          <span className="font-semibold text-on-surface">
            NO CENTRAL WAREHOUSES • Direct Dispatch from {farmCount} Farm{farmCount === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 bg-surface-container-lowest px-3 py-1 rounded-full border border-outline-variant/30 text-primary font-semibold">
            <Snowflake className="w-3.5 h-3.5 text-secondary" />
            Target Cold Chain: <strong className="font-bold">3.8°C</strong> Verified
          </span>
          <span className="hidden md:inline-flex items-center gap-1 text-secondary font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            100% Direct Escrow
          </span>
        </div>
      </div>

      {/* Breadcrumb & Header */}
      <div className="space-y-3">
        <nav className="flex items-center gap-1.5 text-xs text-on-surface-variant flex-wrap">
          <Link href="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/cart" className="hover:text-primary">
            Cart ({itemCount} items)
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>Cold-Chain Checkout</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-primary font-bold">{meta.label}</span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold uppercase tracking-wider">
              <Sprout className="w-3 h-3" />
              {meta.badge}
            </span>
            <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-primary tracking-tight">
              {meta.title}
            </h1>
            <p className="text-body-sm sm:text-body-md text-on-surface-variant">{meta.subtitle}</p>
          </div>

          <div className="inline-flex items-center gap-2.5 bg-surface-container-lowest px-4 py-2.5 rounded-xl border border-outline-variant/30 shadow-sm shrink-0 self-start lg:self-auto">
            <ShieldCheck className="w-5 h-5 text-primary" />
            <div className="text-xs">
              <p className="font-bold text-on-surface">100% Direct Escrow</p>
              <p className="text-on-surface-variant">85% Guaranteed Farm Transfer</p>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="bg-surface-container-lowest rounded-2xl p-3 sm:p-4 border border-outline-variant/30 shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {[
            { num: 1 as const, label: "Delivery Address" },
            { num: 2 as const, label: "Farm Dispatch Windows" },
            { num: 3 as const, label: "Payment & Eco-Deposit" },
            { num: 4 as const, label: "Review & Place Order" },
          ].map((item) => {
            const isDone = step > item.num;
            const isActive = step === item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => onSelectStep(item.num)}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                  isActive
                    ? "bg-primary text-on-primary border-primary shadow-md"
                    : isDone
                    ? "bg-secondary-container/35 text-on-surface border-secondary/40 hover:bg-secondary-container/50"
                    : "bg-surface-container-low text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
                )}
              >
                <span
                  className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0",
                    isActive
                      ? "bg-secondary-fixed text-on-secondary-fixed"
                      : isDone
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-lowest text-on-surface-variant border border-outline-variant/40"
                  )}
                >
                  {isDone ? <Check className="w-4 h-4" /> : item.num}
                </span>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wider",
                      isActive ? "text-secondary-fixed" : "text-on-surface-variant"
                    )}
                  >
                    {item.num === 4 ? "Final Step" : `Step 0${item.num}`}
                  </p>
                  <p className="text-xs sm:text-sm font-bold truncate">{item.label}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
