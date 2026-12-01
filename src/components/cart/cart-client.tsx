"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ShoppingBasket,
  Trash2,
  Bookmark,
  Minus,
  Plus,
  Truck,
  Tag,
  ArrowRight,
  MapPin,
  Sprout,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, CartItemView } from "@/components/providers/app-providers";
import { formatCurrency, cn } from "@/lib/utils";
import { calculateCouponDiscount } from "@/lib/calculations";

interface CouponState {
  code: string;
  title: string;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  discountAmount: number;
}

export function CartClient() {
  const router = useRouter();
  const { data: session } = useSession();
  const {
    currency,
    cartItems,
    isLoadingCart,
    updateCartQty,
    removeCartItem,
    toggleSavedForLater,
    updateFarmNote,
  } = useApp();

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponState | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  const activeItems = useMemo(() => cartItems.filter((i) => !i.savedForLater), [cartItems]);
  const savedItems = useMemo(() => cartItems.filter((i) => i.savedForLater), [cartItems]);

  const farmGroups = useMemo(() => {
    const map = new Map<
      string,
      { farm: CartItemView["farm"]; items: CartItemView[]; subtotal: number; deliveryFee: number }
    >();

    for (const item of activeItems) {
      const existing = map.get(item.farm.id);
      if (existing) {
        existing.items.push(item);
        existing.subtotal += item.unitPrice * item.quantity;
      } else {
        map.set(item.farm.id, {
          farm: item.farm,
          items: [item],
          subtotal: item.unitPrice * item.quantity,
          deliveryFee: 0,
        });
      }
    }

    for (const group of map.values()) {
      group.deliveryFee =
        group.subtotal >= group.farm.freeDeliveryMinOrder ? 0 : group.farm.baseDeliveryFee;
    }

    return Array.from(map.values());
  }, [activeItems]);

  const subtotal = farmGroups.reduce((s, g) => s + g.subtotal, 0);
  const deliveryTotal = farmGroups.reduce((s, g) => s + g.deliveryFee, 0);

  const liveDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const res = calculateCouponDiscount({
      subtotal,
      discountType: appliedCoupon.discountType,
      discountValue: appliedCoupon.discountValue,
    });
    return res.eligible ? Math.min(appliedCoupon.discountAmount, res.discountAmount || appliedCoupon.discountAmount) : 0;
  }, [appliedCoupon, subtotal]);

  const grandTotal = Math.max(0, subtotal + deliveryTotal - liveDiscount);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setValidatingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Invalid coupon code");
      } else {
        const state: CouponState = {
          code: data.coupon.code,
          title: data.coupon.title,
          discountType: data.coupon.discountType,
          discountValue: data.coupon.discountValue,
          discountAmount: data.discountAmount,
        };
        setAppliedCoupon(state);
        sessionStorage.setItem("ff_coupon", data.coupon.code);
        toast.success(`Applied ${data.coupon.code}!`);
      }
    } finally {
      setValidatingCoupon(false);
    }
  };

  const proceedToCheckout = () => {
    if (!session?.user) {
      toast.info("Sign in to complete your multi-farm checkout");
      router.push("/sign-in?callbackUrl=/checkout");
      return;
    }
    router.push("/checkout");
  };

  if (isLoadingCart && cartItems.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-margin py-16 text-center text-on-surface-variant">
        Loading your farm basket...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      {/* Progress Stepper */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/30 flex items-center justify-between gap-2 overflow-x-auto">
        {[
          { step: "1", label: "Multi-Vendor Cart", active: true },
          { step: "2", label: "Direct Checkout & Dispatch", active: false },
          { step: "3", label: "Live Order Tracking", active: false },
        ].map((item, idx) => (
          <div key={item.step} className="flex items-center gap-3 whitespace-nowrap">
            <span
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center font-label-md font-bold",
                item.active ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"
              )}
            >
              {item.step}
            </span>
            <span className={cn("font-label-md font-bold", item.active ? "text-primary" : "text-on-surface-variant")}>
              {item.label}
            </span>
            {idx < 2 && <span className="hidden sm:inline text-outline-variant mx-3">→</span>}
          </div>
        ))}
      </div>

      {activeItems.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-3xl p-12 text-center border border-outline-variant/30 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-secondary-container text-on-secondary-container flex items-center justify-center mx-auto">
            <ShoppingBasket className="w-8 h-8" />
          </div>
          <h1 className="font-headline-md font-bold text-on-surface">Your Multi-Farm Basket is Empty</h1>
          <p className="text-body-md text-on-surface-variant max-w-md mx-auto">
            Mix freshly harvested vegetables, heirloom fruits, and wild honey from multiple verified growers in a single checkout.
          </p>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold hover:bg-primary-container"
          >
            Browse Today&apos;s Harvests
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Farm-Grouped Cards */}
          <div className="lg:col-span-8 space-y-6">
            {farmGroups.map((group) => {
              const progressPct = Math.min(
                100,
                Math.round((group.subtotal / Math.max(1, group.farm.freeDeliveryMinOrder)) * 100)
              );
              const remainingForFree = Math.max(0, group.farm.freeDeliveryMinOrder - group.subtotal);
              const currentNote = notesDraft[group.farm.id] ?? group.items[0]?.farmNote ?? "";

              return (
                <div
                  key={group.farm.id}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm"
                >
                  {/* Farm Header */}
                  <div className="p-5 bg-surface-container-low/70 border-b border-outline-variant/25 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Sprout className="w-5 h-5 text-primary" />
                        <div>
                          <Link
                            href={`/farms/${group.farm.slug}`}
                            className="font-headline-sm font-bold text-on-surface hover:text-primary"
                          >
                            {group.farm.name}
                          </Link>
                          <p className="text-label-sm text-on-surface-variant flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {group.farm.district} • {group.farm.distanceKm} km away • Lead: {group.farm.farmerName}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-label-sm font-bold text-primary">
                        {group.deliveryFee === 0
                          ? "Free Cold Delivery Unlocked"
                          : `Farm Dispatch Fee: ${formatCurrency(group.deliveryFee, currency)}`}
                      </span>
                    </div>

                    {/* Free delivery progress bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>
                          {remainingForFree === 0
                            ? "You unlocked free cold-chain shipping from this farm!"
                            : `Add ${formatCurrency(remainingForFree, currency)} more from ${group.farm.name} for free delivery`}
                        </span>
                        <span className="font-bold text-primary">{progressPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                        <div className="h-full bg-secondary rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-outline-variant/20">
                    {group.items.map((item) => (
                      <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <Link
                            href={`/products/${item.productSlug}`}
                            className="w-20 h-20 rounded-xl overflow-hidden bg-surface-container shrink-0"
                          >
                            <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover" />
                          </Link>
                          <div className="min-w-0 space-y-1">
                            <Link
                              href={`/products/${item.productSlug}`}
                              className="font-label-md font-bold text-on-surface hover:text-primary block truncate"
                            >
                              {item.productName}
                            </Link>
                            <p className="text-label-sm text-on-surface-variant">
                              {item.unitLabel} • {formatCurrency(item.unitPrice, currency)} each
                            </p>
                            <div className="flex items-center gap-3 pt-1">
                              <button
                                type="button"
                                onClick={() => toggleSavedForLater(item.id)}
                                className="text-xs font-semibold text-on-surface-variant hover:text-primary inline-flex items-center gap-1"
                              >
                                <Bookmark className="w-3.5 h-3.5" />
                                Save for later
                              </button>
                              <button
                                type="button"
                                onClick={() => removeCartItem(item.id)}
                                className="text-xs font-semibold text-error hover:underline inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-5">
                          <div className="flex items-center bg-surface-container-low border border-outline-variant/40 rounded-lg px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.quantity - 1)}
                              className="p-1.5 rounded hover:bg-surface-container"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-label-md font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.id, Math.min(item.stockAvailable, item.quantity + 1))
                              }
                              className="p-1.5 rounded hover:bg-surface-container"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-right min-w-[90px]">
                            <p className="font-headline-sm font-extrabold text-on-surface tabular-nums">
                              {formatCurrency(item.unitPrice * item.quantity, currency)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Grower Note + Farm Subtotal */}
                  <div className="p-5 bg-surface-container-low/50 border-t border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1 flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-on-surface-variant shrink-0" />
                      <input
                        type="text"
                        value={currentNote}
                        onChange={(e) => setNotesDraft((prev) => ({ ...prev, [group.farm.id]: e.target.value }))}
                        onBlur={() => {
                          if (currentNote.trim()) {
                            updateFarmNote(group.farm.id, currentNote.trim());
                          }
                        }}
                        placeholder="Add harvest preference note for grower (e.g. firm tomatoes)..."
                        className="w-full px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                      />
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-label-sm text-on-surface-variant mr-2">Farm Subtotal:</span>
                      <span className="font-headline-sm font-bold text-primary tabular-nums">
                        {formatCurrency(group.subtotal, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Sticky Summary */}
          <aside className="lg:col-span-4 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm lg:sticky lg:top-24 space-y-5">
            <h2 className="font-headline-sm font-bold text-on-surface">Unified Order Summary</h2>

            {/* Coupon Input */}
            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label className="text-label-sm font-bold text-on-surface-variant block">
                Promo or Harvest Coupon (Try: HARVEST10 or ORGANIC100)
              </label>
              <div className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40">
                  <Tag className="w-4 h-4 text-primary shrink-0" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter code"
                    className="w-full bg-transparent text-body-sm uppercase focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={validatingCoupon}
                  className="px-4 py-2 rounded-lg bg-surface-container text-primary font-label-sm font-bold hover:bg-secondary-container"
                >
                  Apply
                </button>
              </div>
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs bg-secondary-container/40 text-primary px-3 py-2 rounded-lg">
                  <span className="inline-flex items-center gap-1 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {appliedCoupon.code} (-{formatCurrency(liveDiscount, currency)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      sessionStorage.removeItem("ff_coupon");
                    }}
                    className="underline font-semibold"
                  >
                    Remove
                  </button>
                </div>
              )}
            </form>

            {/* Totals Breakdown */}
            <div className="space-y-2.5 pt-3 border-t border-outline-variant/25 text-body-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Produce Subtotal ({farmGroups.length} farms)</span>
                <span className="font-semibold tabular-nums">{formatCurrency(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Cold-Chain Farm Dispatch</span>
                <span className="font-semibold tabular-nums">
                  {deliveryTotal === 0 ? "Free" : formatCurrency(deliveryTotal, currency)}
                </span>
              </div>
              {liveDiscount > 0 && (
                <div className="flex justify-between text-secondary font-semibold">
                  <span>Coupon Discount</span>
                  <span className="tabular-nums">-{formatCurrency(liveDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-outline-variant/25 text-base font-extrabold text-primary">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatCurrency(grandTotal, currency)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={proceedToCheckout}
              className="w-full py-3.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <span>Proceed to 4-Step Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="rounded-xl bg-surface-container-low p-3.5 text-xs text-on-surface-variant flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <p>
                Separate farm sub-orders are dispatched simultaneously in insulated 4.5°C vehicles so every grower tracks their exact commission split (85% direct to farmer).
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Saved For Later */}
      {savedItems.length > 0 && (
        <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
          <h3 className="font-headline-sm font-bold text-on-surface">
            Saved For Later ({savedItems.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/25"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img src={item.imageUrl} alt={item.productName} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="font-label-md font-bold truncate">{item.productName}</p>
                    <p className="text-xs text-primary font-semibold">
                      {formatCurrency(item.unitPrice, currency)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleSavedForLater(item.id)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold"
                  >
                    Move to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCartItem(item.id)}
                    className="p-1.5 text-error"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
