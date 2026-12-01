"use client";

import React, { useState } from "react";
import {
  Truck,
  Sprout,
  Clock,
  CreditCard,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Leaf,
  Repeat,
  BadgeCheck,
  ArrowLeft,
  ArrowRight,
  Edit3,
  MapPin,
  Calendar,
  Wallet,
  HeartHandshake,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { CurrencyCode, formatCurrency, cn } from "@/lib/utils";
import { CartItemView } from "@/components/providers/app-providers";

export type SlotType = "EXPRESS" | "ECO_BATCH" | "MORNING";

export interface FarmDispatchGroup {
  farm: CartItemView["farm"];
  items: CartItemView[];
  subtotal: number;
  selectedSlotType: SlotType;
  deliveryFee: number;
}

export interface VendorSlotSelection {
  slotType: SlotType;
  slotLabel: string;
  window: string;
  note: string;
}

export interface PaymentOptionItem {
  method: "CASH_ON_DELIVERY" | "BKASH" | "NAGAD" | "ROCKET" | "CARD";
  id: string;
  displayName: string;
  enabled: boolean;
}

export interface AddressSummaryItem {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  district: string;
  city: string;
  area: string;
  street: string;
  deliveryInstructions?: string | null;
}

export const DISPATCH_SLOT_OPTIONS: {
  slotType: SlotType;
  label: string;
  badge: string;
  window: string;
  description: string;
}[] = [
  {
    slotType: "EXPRESS",
    label: "Today Afternoon Express",
    badge: "Fastest: Under 9h Field-to-Table",
    window: "03:30 PM – 05:30 PM • EV-Cold Van #EV-04",
    description: "Direct refrigerated transfer from farm alluvium plot with active humidity seal.",
  },
  {
    slotType: "ECO_BATCH",
    label: "Tonight Evening Window",
    badge: "Eco-Consolidated Route",
    window: "07:00 PM – 09:00 PM • Temperature Controlled Batch",
    description: "Consolidated evening cold-van route with lower carbon & ৳ 20 dispatch savings.",
  },
  {
    slotType: "MORNING",
    label: "Tomorrow Morning Farm Fresh",
    badge: "Dawn Harvest Drop",
    window: "08:00 AM – 10:00 AM • Direct Chilled Shuttle",
    description: "Cut at 05:30 AM sunrise and chilled immediately in 4°C shuttle chamber.",
  },
];

export function DispatchWindowsStep({
  currency,
  farmGroups,
  vendorSlots,
  onSelectSlot,
  onNoteChange,
  generalInstructions,
  onGeneralInstructionsChange,
  onBack,
  onNext,
}: {
  currency: CurrencyCode;
  farmGroups: FarmDispatchGroup[];
  vendorSlots: Record<string, VendorSlotSelection>;
  onSelectSlot: (farmId: string, option: (typeof DISPATCH_SLOT_OPTIONS)[number]) => void;
  onNoteChange: (farmId: string, note: string) => void;
  generalInstructions: string;
  onGeneralInstructionsChange: (val: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-6">
      {/* Info Banner matching Stitch Step 2 */}
      <div className="p-4 sm:p-5 rounded-2xl bg-surface-container-high/80 border border-outline-variant/25 flex items-start gap-3.5 shadow-sm">
        <Truck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-body-sm">
          <p className="font-headline-sm font-bold text-primary">
            {farmGroups.length} Independent Farm Dispatch{farmGroups.length === 1 ? "" : "es"}
          </p>
          <p className="text-on-surface-variant">
            Your produce originates from {farmGroups.length} distinct harvest location
            {farmGroups.length === 1 ? "" : "s"} to preserve root freshness. Each grower books their refrigerated slot directly to your door.
          </p>
        </div>
      </div>

      {/* Per-Farm Dispatch Cards */}
      {farmGroups.map((group) => {
        const chosen = vendorSlots[group.farm.id] ?? {
          slotType: "EXPRESS" as SlotType,
          slotLabel: DISPATCH_SLOT_OPTIONS[0].label,
          window: DISPATCH_SLOT_OPTIONS[0].window,
          note: group.items[0]?.farmNote || "",
        };
        const isFreeUnlocked = group.subtotal >= group.farm.freeDeliveryMinOrder;

        return (
          <div
            key={group.farm.id}
            className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-5"
          >
            {/* Farm Card Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-outline-variant/20">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center text-primary shrink-0">
                  <Sprout className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline-sm font-bold text-on-surface">{group.farm.name}</h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                      <BadgeCheck className="w-3 h-3" /> Verified Organic
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {group.farm.district} • {group.farm.distanceKm} km away • Lead: {group.farm.farmerName}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-surface-container text-primary text-xs font-bold">
                {group.items.length} Item{group.items.length === 1 ? "" : "s"} Allocated
              </span>
            </div>

            {/* Items Thumbnail Strip */}
            <div className="p-3.5 rounded-xl bg-surface-container-low/70 flex flex-wrap gap-4 items-center">
              {group.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-12 h-12 rounded-lg object-cover border border-outline-variant/20 shrink-0"
                  />
                  <div>
                    <p className="text-xs font-bold text-on-surface">{item.productName}</p>
                    <p className="text-[11px] text-on-surface-variant">
                      {item.quantity} × {item.unitLabel} • {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Radio Dispatch Slot Options */}
            <div className="space-y-3">
              <p className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-primary" />
                Select Dispatch Window:
              </p>

              <div className="space-y-2.5">
                {DISPATCH_SLOT_OPTIONS.map((opt) => {
                  const selected = chosen.slotType === opt.slotType;
                  const slotFee = isFreeUnlocked
                    ? 0
                    : opt.slotType === "ECO_BATCH"
                    ? Math.max(30, group.farm.baseDeliveryFee - 20)
                    : group.farm.baseDeliveryFee;

                  return (
                    <button
                      key={opt.slotType}
                      type="button"
                      onClick={() => onSelectSlot(group.farm.id, opt)}
                      className={cn(
                        "w-full p-4 rounded-xl border text-left transition-all flex items-start justify-between gap-4",
                        selected
                          ? "bg-surface-container-high border-primary shadow-sm"
                          : "bg-surface-container-lowest border-outline-variant/35 hover:bg-surface-container-low/70"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0",
                            selected
                              ? "bg-primary border-primary text-on-primary"
                              : "bg-surface-container border-outline-variant"
                          )}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-headline-sm text-sm font-bold text-primary">
                              {opt.label}
                            </span>
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full text-[11px] font-bold",
                                isFreeUnlocked
                                  ? "bg-secondary-container text-on-secondary-container"
                                  : opt.slotType === "EXPRESS"
                                  ? "bg-primary text-on-primary"
                                  : "bg-surface-container text-on-surface-variant"
                              )}
                            >
                              {isFreeUnlocked
                                ? `FREE (> ${formatCurrency(group.farm.freeDeliveryMinOrder, currency)})`
                                : opt.badge}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-on-surface mt-1">{opt.window}</p>
                          <p className="text-[11px] text-on-surface-variant mt-0.5">{opt.description}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {slotFee === 0 ? (
                          <>
                            <p className="font-headline-sm font-extrabold text-secondary text-sm">FREE</p>
                            <p className="text-[11px] text-on-surface-variant line-through">
                              {formatCurrency(group.farm.baseDeliveryFee, currency)}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-headline-sm font-extrabold text-primary text-sm">
                              {formatCurrency(slotFee, currency)}
                            </p>
                            <p className="text-[11px] text-on-surface-variant">dispatch fee</p>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <input
              type="text"
              value={chosen.note}
              onChange={(e) => onNoteChange(group.farm.id, e.target.value)}
              placeholder={`Packing note for ${group.farm.name} (optional)...`}
              className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/35 text-xs"
            />
          </div>
        );
      })}

      {/* Courier Instructions */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-2">
        <label className="text-xs font-bold text-on-surface block">
          Doorstep Cold-Fleet Courier Instructions (Optional)
        </label>
        <input
          type="text"
          value={generalInstructions}
          onChange={(e) => onGeneralInstructionsChange(e.target.value)}
          placeholder="e.g. Ring apartment bell directly; call 10 mins before gate arrival"
          className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/35 text-sm"
        />
      </div>

      {/* Navigation */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-surface-container text-primary hover:bg-surface-container-high font-label-md font-bold inline-flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Delivery Address
        </button>
        <button
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold inline-flex items-center justify-center gap-2 shadow-md"
        >
          Continue to Payment & Eco-Deposit <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function PaymentAndEcoStep({
  currency,
  paymentMethods,
  selectedMethod,
  onSelectMethod,
  ecoDepositIncluded,
  onToggleEcoDeposit,
  tipAmount,
  onSelectTip,
  farmNames,
  onBack,
  onNext,
}: {
  currency: CurrencyCode;
  paymentMethods: PaymentOptionItem[];
  selectedMethod: PaymentOptionItem["method"];
  onSelectMethod: (m: PaymentOptionItem["method"]) => void;
  ecoDepositIncluded: boolean;
  onToggleEcoDeposit: (v: boolean) => void;
  tipAmount: number;
  onSelectTip: (amt: number) => void;
  farmNames: string[];
  onBack: () => void;
  onNext: () => void;
}) {
  const [customMode, setCustomMode] = useState(
    tipAmount > 0 && ![0, 30, 50, 100].includes(tipAmount)
  );

  return (
    <div className="space-y-6">
      {/* SECTION 1: Settlement Gateway */}
      <section className="bg-surface-container-lowest rounded-2xl p-6 sm:p-7 border border-outline-variant/30 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center text-xs font-extrabold">
                1
              </span>
              <h2 className="font-headline-sm font-bold text-on-surface text-lg">
                Select Settlement Gateway
              </h2>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Encrypted direct escrow releasing 85% directly to verified farmer ledgers upon delivery.
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-secondary bg-surface-container-low px-3 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5" /> 256-Bit SSL Secured
          </span>
        </div>

        <div className="space-y-3">
          {paymentMethods.map((pm) => {
            const active = selectedMethod === pm.method;
            const subtitle =
              pm.method === "CASH_ON_DELIVERY"
                ? "Inspect cold crates and produce crispness before handing settlement to courier."
                : pm.enabled
                ? "Instant settlement gateway ready with tokenized verification."
                : "Requires live merchant credentials in server environment; choose Cash on Delivery to complete real orders.";

            return (
              <button
                key={pm.method}
                type="button"
                disabled={!pm.enabled}
                onClick={() => onSelectMethod(pm.method)}
                className={cn(
                  "w-full p-5 rounded-xl border text-left transition-all flex items-start justify-between gap-4",
                  !pm.enabled
                    ? "opacity-60 cursor-not-allowed bg-surface-container-low/60 border-outline-variant/25"
                    : active
                    ? "bg-surface-container-low border-primary shadow-sm"
                    : "bg-surface-container-lowest border-outline-variant/35 hover:bg-surface-container-low/50"
                )}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={cn(
                      "mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0",
                      active
                        ? "bg-primary border-primary text-on-primary"
                        : "bg-surface-container-high border-outline-variant"
                    )}
                  >
                    {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-headline-sm text-sm sm:text-base font-bold text-on-surface">
                        {pm.displayName}
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[11px] font-bold",
                          pm.enabled
                            ? "bg-secondary-fixed text-on-secondary-fixed"
                            : "bg-surface-container text-on-surface-variant"
                        )}
                      >
                        {pm.method === "CASH_ON_DELIVERY"
                          ? "Doorstep Inspection"
                          : pm.enabled
                          ? "Active"
                          : "Merchant Key Required"}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1">{subtitle}</p>
                  </div>
                </div>
                <CreditCard className="w-5 h-5 text-primary shrink-0 mt-1" />
              </button>
            );
          })}
        </div>

        {paymentMethods.some((m) => !m.enabled) && (
          <div className="flex items-start gap-2 rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">
            <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span>
              bKash, Nagad, Rocket, and SSLCommerz unlock automatically when merchant secrets are added to `.env`. Cash on Harvest Delivery is 100% active now.
            </span>
          </div>
        )}
      </section>

      {/* SECTION 2: Circular Packaging System */}
      <section className="bg-surface-container-lowest rounded-2xl p-6 sm:p-7 border border-outline-variant/30 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center text-xs font-extrabold">
              2
            </span>
            <h2 className="font-headline-sm font-bold text-on-surface text-lg">
              Circular Packaging System
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold inline-flex items-center gap-1">
            <Repeat className="w-3.5 h-3.5" /> Closed-Loop Hub
          </span>
        </div>

        <label className="block bg-surface-container-low rounded-xl p-5 border border-outline-variant/30 cursor-pointer">
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={ecoDepositIncluded}
              onChange={(e) => onToggleEcoDeposit(e.target.checked)}
              className="mt-1 w-5 h-5 rounded accent-primary cursor-pointer"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-headline-sm text-base font-bold text-on-surface">
                  Opt-In: Circular Packaging Eco-Deposit
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold">
                  +{formatCurrency(50, currency)} (100% Refundable)
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">
                Your harvest arrives in reusable insulated crates with zero-chemical eutectic cooling gel packs. Return crates on this or your next order for a full credit refund.
              </p>
            </div>
          </div>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { icon: Leaf, title: "100% Plastic-Free", sub: "Starch & Jute liners" },
            { icon: Repeat, title: "Reused 28+ Cycles", sub: "Sanitized every round" },
            { icon: BadgeCheck, title: "SRDI Certified", sub: "Zero soil contamination" },
          ].map((tile) => (
            <div
              key={tile.title}
              className="bg-surface-container-low/60 rounded-xl p-3.5 flex items-center gap-3 border border-outline-variant/20"
            >
              <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <tile.icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-on-surface">{tile.title}</p>
                <p className="text-[11px] text-on-surface-variant">{tile.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: Harvester Appreciation Tip */}
      <section className="bg-surface-container-lowest rounded-2xl p-6 sm:p-7 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center text-xs font-extrabold">
              3
            </span>
            <h2 className="font-headline-sm font-bold text-on-surface text-lg">
              Harvester & Picker Appreciation Tip
            </h2>
          </div>
          <span className="text-xs text-on-surface-variant hidden sm:inline">
            100% Direct Field Distribution
          </span>
        </div>

        <p className="text-xs text-on-surface-variant leading-relaxed">
          Direct incentive shared equally with dawn harvest hands at{" "}
          <strong className="text-primary">{farmNames.join(", ")}</strong> who hand-pick and pack your order before sunrise.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {[0, 30, 50, 100].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setCustomMode(false);
                onSelectTip(val);
              }}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold border transition-all",
                !customMode && tipAmount === val
                  ? "bg-primary text-on-primary border-primary shadow-sm"
                  : "bg-surface-container-low text-on-surface border-outline-variant/35 hover:bg-surface-container"
              )}
            >
              {val === 0 ? "৳ 0" : `${formatCurrency(val, currency)}${val === 50 ? " (Recommended)" : ""}`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomMode(true)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold border transition-all",
              customMode
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/35"
            )}
          >
            Custom
          </button>

          {customMode && (
            <input
              type="number"
              min={0}
              max={5000}
              value={tipAmount}
              onChange={(e) => onSelectTip(Math.max(0, Math.min(5000, Number(e.target.value) || 0)))}
              placeholder="Amount (BDT)"
              className="w-32 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/40 text-xs font-bold"
            />
          )}
        </div>
      </section>

      {/* Navigation */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-surface-container text-primary hover:bg-surface-container-high font-label-md font-bold inline-flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dispatch Windows
        </button>
        <button
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold inline-flex items-center justify-center gap-2 shadow-md"
        >
          Continue to Review & Place Order <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function ReviewAndPlaceOrderStep({
  currency,
  selectedAddress,
  contactlessOtpEnabled,
  generalInstructions,
  farmGroups,
  vendorSlots,
  paymentDisplayName,
  ecoDepositIncluded,
  tipAmount,
  grandTotal,
  placingOrder,
  onEditStep,
  onPlaceOrder,
}: {
  currency: CurrencyCode;
  selectedAddress: AddressSummaryItem | null;
  contactlessOtpEnabled: boolean;
  generalInstructions: string;
  farmGroups: FarmDispatchGroup[];
  vendorSlots: Record<string, VendorSlotSelection>;
  paymentDisplayName: string;
  ecoDepositIncluded: boolean;
  tipAmount: number;
  grandTotal: number;
  placingOrder: boolean;
  onEditStep: (step: 1 | 2 | 3) => void;
  onPlaceOrder: () => void;
}) {
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [alertsAccepted, setAlertsAccepted] = useState(true);

  return (
    <div className="space-y-5">
      {/* SECTION 01: Delivery Address */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex items-center justify-between bg-surface-container-low/70 px-4 py-2.5 rounded-xl">
          <div className="flex items-center gap-3">
            <MapPin className="w-5 h-5 text-primary" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                Section 01
              </span>
              <h2 className="font-headline-sm font-bold text-primary">Delivery Address & Destination</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onEditStep(1)}
            className="px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex items-center gap-1 hover:bg-secondary-container"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit Step 1
          </button>
        </div>

        {selectedAddress ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-on-surface">{selectedAddress.recipientName}</span>
                <span className="px-2 py-0.5 rounded-full bg-secondary-fixed/60 text-on-secondary-fixed text-[11px] font-bold">
                  {selectedAddress.label}
                </span>
              </div>
              <p className="text-on-surface-variant">
                {selectedAddress.street}, {selectedAddress.area}, {selectedAddress.city}, {selectedAddress.district}
              </p>
              <p className="text-xs font-semibold text-primary">{selectedAddress.phone}</p>
            </div>

            <div className="bg-surface-container-low p-3.5 rounded-xl space-y-1.5 text-xs">
              <p className="font-bold text-on-surface">
                Courier Instructions:{" "}
                <span className="font-normal text-on-surface-variant">
                  {generalInstructions || selectedAddress.deliveryInstructions || "Standard doorstep cold handover."}
                </span>
              </p>
              <p className="text-secondary font-semibold">
                {contactlessOtpEnabled
                  ? "✓ Contactless gate drop with 4-digit OTP verification enabled"
                  : "• Standard recipient signature at handover"}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-error font-semibold">No address selected — click Edit Step 1.</p>
        )}
      </div>

      {/* SECTION 02: Multi-Farm Dispatch Windows */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex items-center justify-between bg-surface-container-low/70 px-4 py-2.5 rounded-xl">
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-primary" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                Section 02
              </span>
              <h2 className="font-headline-sm font-bold text-primary">
                Scheduled Multi-Farm Dispatch Windows
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onEditStep(2)}
            className="px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex items-center gap-1 hover:bg-secondary-container"
          >
            <Clock className="w-3.5 h-3.5" /> Edit Step 2
          </button>
        </div>

        <div className="space-y-3">
          {farmGroups.map((g) => {
            const slot = vendorSlots[g.farm.id] ?? {
              slotType: "EXPRESS",
              slotLabel: DISPATCH_SLOT_OPTIONS[0].label,
              window: DISPATCH_SLOT_OPTIONS[0].window,
              note: "",
            };
            return (
              <div
                key={g.farm.id}
                className="p-4 rounded-xl bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-label-md font-bold text-on-surface">{g.farm.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-[11px] font-semibold">
                      {g.farm.district}, {g.farm.distanceKm} km
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-fixed/60 text-on-secondary-fixed text-[11px] font-bold">
                      Organic Certified
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    {g.items.length} item{g.items.length === 1 ? "" : "s"}:{" "}
                    {g.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="text-xs font-bold text-primary">{slot.slotLabel}</p>
                  <p className="text-[11px] font-semibold text-on-surface-variant">{slot.window}</p>
                  <p className="text-[11px] font-bold text-secondary">
                    {g.deliveryFee === 0 ? "FREE Dispatch" : formatCurrency(g.deliveryFee, currency)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 03: Payment & Packaging Deposit */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex items-center justify-between bg-surface-container-low/70 px-4 py-2.5 rounded-xl">
          <div className="flex items-center gap-3">
            <Wallet className="w-5 h-5 text-primary" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                Section 03
              </span>
              <h2 className="font-headline-sm font-bold text-primary">
                Payment Method & Packaging Deposit
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onEditStep(3)}
            className="px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex items-center gap-1 hover:bg-secondary-container"
          >
            <CreditCard className="w-3.5 h-3.5" /> Edit Step 3
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-4 rounded-xl bg-surface-container-low space-y-1">
            <span className="text-on-surface-variant font-bold">Settlement Method</span>
            <p className="font-headline-sm font-bold text-primary text-base">{paymentDisplayName}</p>
            <p className="text-secondary font-semibold">Escrow Verified</p>
          </div>
          <div className="p-4 rounded-xl bg-surface-container-low space-y-1">
            <span className="text-on-surface-variant font-bold">Circular Eco-Packaging</span>
            <p className="font-headline-sm font-bold text-on-surface text-base">
              {ecoDepositIncluded ? `${formatCurrency(50, currency)} (Refundable)` : "Standard Craft Liner"}
            </p>
            <p className="text-on-surface-variant">Zero single-use plastic crate option</p>
          </div>
          <div className="p-4 rounded-xl bg-surface-container-low space-y-1">
            <span className="text-on-surface-variant font-bold inline-flex items-center gap-1">
              <HeartHandshake className="w-3.5 h-3.5 text-primary" /> Harvester Direct Tip
            </span>
            <p className="font-headline-sm font-bold text-primary text-base">
              {formatCurrency(tipAmount, currency)}
            </p>
            <p className="text-on-surface-variant">100% shared with dawn picking teams</p>
          </div>
        </div>
      </div>

      {/* SECTION 04: Final Consent & Harvest Authorization */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-3">
        <h3 className="font-headline-sm font-bold text-primary flex items-center gap-2">
          <ShieldCheck className="w-5 h-5" /> Final Consent & Harvest Authorization
        </h3>
        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-surface-container-low cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-primary"
          />
          <span>
            <strong className="text-primary">I agree to the FarmFresh Direct Organic Traceability Terms</strong> and authorize partner farms to harvest fresh morning batches while maintaining sub-6°C cold-chain transit.
          </span>
        </label>
        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-surface-container-low cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={alertsAccepted}
            onChange={(e) => setAlertsAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-primary"
          />
          <span>
            Send live cold-van dispatch status, harvest batch stamps, and doorstep handover OTP alerts.
          </span>
        </label>
      </div>

      {/* Bottom Primary CTA Banner matching Stitch Step 4 */}
      <div className="bg-primary rounded-2xl p-6 sm:p-7 text-on-primary shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary-fixed">
              Ready to dispatch
            </span>
            <p className="font-headline-sm text-xl sm:text-2xl font-extrabold text-white">
              Finalized Direct Harvest Total: {formatCurrency(grandTotal, currency)}
            </p>
            <p className="text-xs text-white/80">
              {farmGroups.length} independent farm{farmGroups.length === 1 ? "" : "s"} queued for immediate fulfillment.
            </p>
          </div>

          <button
            type="button"
            disabled={placingOrder || !selectedAddress || !termsAccepted}
            onClick={onPlaceOrder}
            className="w-full md:w-auto px-7 py-4 rounded-xl bg-secondary-fixed text-on-secondary-fixed hover:opacity-95 font-label-md font-extrabold inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-50"
          >
            {placingOrder ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            <span>Confirm & Place Direct Farm Order • {formatCurrency(grandTotal, currency)}</span>
          </button>
        </div>

        <div className="pt-3 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs text-white/90 font-semibold">
          <span>✓ Zero Intermediaries</span>
          <span>✓ Free 24h Purity Replacement</span>
          <span>✓ 85% Value Back to Growers</span>
        </div>
      </div>
    </div>
  );
}
