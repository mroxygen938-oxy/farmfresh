"use client";

import React from "react";
import {
  Tag,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Loader2,
  Lock,
} from "lucide-react";
import { CurrencyCode, formatCurrency } from "@/lib/utils";
import { CartItemView } from "@/components/providers/app-providers";

interface CheckoutSidebarProps {
  currency: CurrencyCode;
  activeItems: CartItemView[];
  farmGroupsCount: number;
  subtotal: number;
  deliveryFeeTotal: number;
  discountAmount: number;
  ecoDeposit: number;
  tipAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  grandTotal: number;
  couponCode: string;
  couponAppliedLabel: string | null;
  onCouponInputChange: (val: string) => void;
  onApplyCoupon: () => void;
  onRemoveCoupon: () => void;
  step: 1 | 2 | 3 | 4;
  placingOrder: boolean;
  canSubmit: boolean;
  onPlaceOrder: () => void;
}

export function CheckoutSidebar({
  currency,
  activeItems,
  farmGroupsCount,
  subtotal,
  deliveryFeeTotal,
  discountAmount,
  ecoDeposit,
  tipAmount,
  taxRatePercent,
  taxAmount,
  grandTotal,
  couponCode,
  couponAppliedLabel,
  onCouponInputChange,
  onApplyCoupon,
  onRemoveCoupon,
  step,
  placingOrder,
  canSubmit,
  onPlaceOrder,
}: CheckoutSidebarProps) {
  const directGrowerEquity = Math.max(0, subtotal - discountAmount) * 0.85;

  return (
    <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-md space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/25">
          <div>
            <h2 className="font-headline-sm font-bold text-primary">Harvest Basket</h2>
            <p className="text-xs text-on-surface-variant">
              {farmGroupsCount} Certified Farms • {activeItems.reduce((s, i) => s + i.quantity, 0)} Fresh Items
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-bold">
            Morning Harvest
          </span>
        </div>

        {/* Itemized Mini List */}
        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
          {activeItems.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-2 rounded-xl bg-surface-container-low">
              <img
                src={item.imageUrl}
                alt={item.productName}
                className="w-11 h-11 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-on-surface truncate">{item.productName}</p>
                <p className="text-[11px] text-secondary font-medium truncate">
                  {item.farm.name} • {item.quantity} × {item.unitLabel}
                </p>
              </div>
              <span className="text-xs font-extrabold text-primary tabular-nums shrink-0">
                {formatCurrency(item.unitPrice * item.quantity, currency)}
              </span>
            </div>
          ))}
        </div>

        {/* Promo Coupon Field */}
        <div className="space-y-2 pt-1">
          <div className="flex gap-2">
            <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40">
              <Tag className="w-3.5 h-3.5 text-primary shrink-0" />
              <input
                type="text"
                value={couponCode}
                onChange={(e) => onCouponInputChange(e.target.value.toUpperCase())}
                placeholder="Voucher (HARVEST10)"
                className="w-full bg-transparent text-xs uppercase focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onApplyCoupon}
              className="px-3.5 py-2 rounded-lg bg-surface-container text-primary text-xs font-bold hover:bg-secondary-container"
            >
              Apply
            </button>
          </div>
          {couponAppliedLabel && (
            <div className="flex items-center justify-between text-xs bg-secondary-container/35 text-primary px-3 py-1.5 rounded-lg">
              <span className="font-bold">Applied: {couponAppliedLabel}</span>
              <button type="button" onClick={onRemoveCoupon} className="underline font-semibold">
                Remove
              </button>
            </div>
          )}
        </div>

        {/* Cost Ledger */}
        <div className="space-y-2 pt-3 border-t border-outline-variant/25 text-xs sm:text-sm">
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Fresh Produce Subtotal</span>
            <span className="font-semibold tabular-nums">{formatCurrency(subtotal, currency)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Multi-Farm Cold Dispatch</span>
            <span className="font-semibold tabular-nums">
              {deliveryFeeTotal === 0 ? "FREE" : formatCurrency(deliveryFeeTotal, currency)}
            </span>
          </div>
          {ecoDeposit > 0 && (
            <div className="flex justify-between">
              <span className="text-on-surface-variant">
                Eco-Pack Deposit{" "}
                <span className="px-1.5 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                  REFUNDABLE
                </span>
              </span>
              <span className="font-semibold tabular-nums">+{formatCurrency(ecoDeposit, currency)}</span>
            </div>
          )}
          {discountAmount > 0 && (
            <div className="flex justify-between text-secondary font-bold">
              <span>Promo Discount</span>
              <span className="tabular-nums">-{formatCurrency(discountAmount, currency)}</span>
            </div>
          )}
          {tipAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Harvester Community Tip</span>
              <span className="font-semibold tabular-nums">{formatCurrency(tipAmount, currency)}</span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Tax ({taxRatePercent}%)</span>
              <span className="font-semibold tabular-nums">{formatCurrency(taxAmount, currency)}</span>
            </div>
          )}
        </div>

        {/* Highlighted Forest Green Payable Box + 85% Grower Equity */}
        <div className="rounded-xl bg-primary text-on-primary p-4 space-y-2 shadow-sm">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-secondary-fixed">
                Total Payable Now
              </p>
              <p className="font-headline-lg text-2xl font-extrabold text-white tabular-nums">
                {formatCurrency(grandTotal, currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold text-white/80">Direct To Farmers (85%)</p>
              <p className="text-sm font-extrabold text-secondary-fixed tabular-nums">
                {formatCurrency(directGrowerEquity, currency)}
              </p>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-secondary-fixed w-[85%] rounded-full" />
          </div>
          <p className="text-[10px] text-white/80">
            Zero middleman deductions • Escrow settles upon cold-chain delivery confirmation.
          </p>
        </div>

        {step === 4 && (
          <button
            type="button"
            disabled={placingOrder || !canSubmit}
            onClick={onPlaceOrder}
            className="w-full py-3.5 rounded-xl bg-secondary-fixed text-on-secondary-fixed hover:opacity-95 font-label-md font-extrabold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
          >
            {placingOrder ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            <span>Place Order Now ({formatCurrency(grandTotal, currency)})</span>
          </button>
        )}
      </div>

      {/* 100% Crop Crispness Guarantee Box */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-secondary-container text-primary flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-label-md font-bold text-on-surface">100% Crop Crispness Guarantee</h3>
            <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
              If cold chamber temperature exceeds 6°C at handover or greens show wilting, immediate credit or fresh harvest dispatch is issued within 24 hours.
            </p>
          </div>
        </div>
        <div className="pt-2 border-t border-outline-variant/20 flex items-center gap-2 text-xs text-secondary font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          <span>256-Bit Encrypted Agricultural Escrow</span>
          <ShieldCheck className="w-4 h-4 ml-auto text-primary" />
        </div>
      </div>
    </aside>
  );
}
