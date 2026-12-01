"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Plus, CheckCircle2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useApp, CartItemView } from "@/components/providers/app-providers";
import { cn } from "@/lib/utils";
import { calculateCouponDiscount } from "@/lib/calculations";
import { CheckoutStepper, CheckoutStepNumber } from "@/components/checkout/checkout-stepper";
import { CheckoutSidebar } from "@/components/checkout/checkout-sidebar";
import {
  DISPATCH_SLOT_OPTIONS,
  DispatchWindowsStep,
  PaymentAndEcoStep,
  ReviewAndPlaceOrderStep,
  SlotType,
  VendorSlotSelection,
  PaymentOptionItem,
  AddressSummaryItem,
} from "@/components/checkout/checkout-steps-content";

interface DeliveryAreaItem {
  id: string;
  zoneCode: string;
  name: string;
  district: string;
  areas: string[];
  baseFee: number;
  freeThreshold: number;
  estimatedHours: string;
}

interface CheckoutClientProps {
  initialStep?: CheckoutStepNumber;
  initialAddresses: AddressSummaryItem[];
  deliveryAreas: DeliveryAreaItem[];
  paymentMethods: PaymentOptionItem[];
  taxRatePercent: number;
  userName: string;
  userPhone?: string | null;
}

export function CheckoutClient({
  initialStep = 1,
  initialAddresses,
  deliveryAreas,
  paymentMethods,
  taxRatePercent,
  userName,
  userPhone,
}: CheckoutClientProps) {
  const router = useRouter();
  const { currency, cartItems, refreshCart } = useApp();

  const [step, setStep] = useState<CheckoutStepNumber>(initialStep);
  const [addresses, setAddresses] = useState<AddressSummaryItem[]>(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    initialAddresses[0]?.id || ""
  );
  const [showAddressForm, setShowAddressForm] = useState(initialAddresses.length === 0);

  // New Address Form
  const [addrLabel, setAddrLabel] = useState("Home");
  const [recipientName, setRecipientName] = useState(userName);
  const [addrPhone, setAddrPhone] = useState(userPhone || "+88017");
  const [district, setDistrict] = useState("Dhaka");
  const [city, setCity] = useState("Dhaka North");
  const [area, setArea] = useState("Gulshan 2");
  const [street, setStreet] = useState("");
  const [deliveryAreaId, setDeliveryAreaId] = useState(deliveryAreas[0]?.id || "");
  const [addrInstructions, setAddrInstructions] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);

  // Step 2: Dispatch windows per farm
  const [vendorSlots, setVendorSlots] = useState<Record<string, VendorSlotSelection>>({});
  const [contactlessOtpEnabled, setContactlessOtpEnabled] = useState(true);
  const [generalInstructions, setGeneralInstructions] = useState("");

  // Step 3: Payment & Circular options
  const [paymentMethod, setPaymentMethod] = useState<PaymentOptionItem["method"]>("CASH_ON_DELIVERY");
  const [ecoDepositIncluded, setEcoDepositIncluded] = useState(true);
  const [tipAmount, setTipAmount] = useState(50);

  // Coupon & Idempotency
  const [couponCode, setCouponCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponAppliedLabel, setCouponAppliedLabel] = useState<string | null>(null);
  const [idempotencyKey] = useState(
    () => `ff_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const [placingOrder, setPlacingOrder] = useState(false);

  const activeItems = useMemo(() => cartItems.filter((i) => !i.savedForLater), [cartItems]);

  const farmGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        farm: CartItemView["farm"];
        items: CartItemView[];
        subtotal: number;
        selectedSlotType: SlotType;
        deliveryFee: number;
      }
    >();
    for (const item of activeItems) {
      const ex = map.get(item.farm.id);
      if (ex) {
        ex.items.push(item);
        ex.subtotal += item.unitPrice * item.quantity;
      } else {
        const chosenType = vendorSlots[item.farm.id]?.slotType || "EXPRESS";
        map.set(item.farm.id, {
          farm: item.farm,
          items: [item],
          subtotal: item.unitPrice * item.quantity,
          selectedSlotType: chosenType,
          deliveryFee: 0,
        });
      }
    }
    for (const g of map.values()) {
      if (g.subtotal >= g.farm.freeDeliveryMinOrder) {
        g.deliveryFee = 0;
      } else if (g.selectedSlotType === "ECO_BATCH") {
        g.deliveryFee = Math.max(30, g.farm.baseDeliveryFee - 20);
      } else {
        g.deliveryFee = g.farm.baseDeliveryFee;
      }
    }
    return Array.from(map.values());
  }, [activeItems, vendorSlots]);

  const subtotal = farmGroups.reduce((s, g) => s + g.subtotal, 0);
  const deliveryFeeTotal = farmGroups.reduce((s, g) => s + g.deliveryFee, 0);
  const ecoDeposit = ecoDepositIncluded ? 50 : 0;
  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxRatePercent > 0 ? Math.round((taxableBase * taxRatePercent) / 100) : 0;
  const grandTotal = Math.max(
    0,
    subtotal + deliveryFeeTotal - discountAmount + taxAmount + ecoDeposit + tipAmount
  );

  useEffect(() => {
    const saved = sessionStorage.getItem("ff_coupon");
    if (saved && subtotal > 0 && !couponAppliedLabel) {
      setCouponCode(saved);
      fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: saved, subtotal }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.valid) {
            setDiscountAmount(data.discountAmount);
            setCouponAppliedLabel(data.coupon.code);
          }
        })
        .catch(() => undefined);
    }
  }, [subtotal, couponAppliedLabel]);

  const goToStep = (next: CheckoutStepNumber) => {
    if (next > 1 && !selectedAddressId) {
      toast.error("Select or add a delivery address first");
      setStep(1);
      return;
    }
    setStep(next);
    window.history.replaceState(null, "", `/checkout?step=${next}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const res = await fetch("/api/customer/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          recipientName,
          phone: addrPhone,
          district,
          city,
          area,
          street,
          deliveryAreaId: deliveryAreaId || undefined,
          deliveryInstructions: addrInstructions || undefined,
          isDefault: addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save address");
      } else {
        setAddresses((prev) => [data.address, ...prev]);
        setSelectedAddressId(data.address.id);
        setShowAddressForm(false);
        toast.success("Delivery address saved");
      }
    } finally {
      setSavingAddress(false);
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode.trim(), subtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Coupon invalid");
    } else {
      const calc = calculateCouponDiscount({
        subtotal,
        discountType: data.coupon.discountType,
        discountValue: data.coupon.discountValue,
      });
      setDiscountAmount(calc.eligible ? data.discountAmount : 0);
      setCouponAppliedLabel(data.coupon.code);
      sessionStorage.setItem("ff_coupon", data.coupon.code);
      toast.success(`Coupon ${data.coupon.code} applied`);
    }
  };

  const handleRemoveCoupon = () => {
    setDiscountAmount(0);
    setCouponAppliedLabel(null);
    setCouponCode("");
    sessionStorage.removeItem("ff_coupon");
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      toast.error("Please select or add a delivery address");
      goToStep(1);
      return;
    }
    setPlacingOrder(true);
    try {
      const formattedSlots: Record<string, VendorSlotSelection> = {};
      for (const g of farmGroups) {
        const chosen = vendorSlots[g.farm.id];
        formattedSlots[g.farm.id] = {
          slotType: chosen?.slotType || "EXPRESS",
          slotLabel: chosen?.slotLabel || DISPATCH_SLOT_OPTIONS[0].label,
          window: chosen?.window || DISPATCH_SLOT_OPTIONS[0].window,
          note: chosen?.note || g.items[0]?.farmNote || "",
        };
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          addressId: selectedAddressId,
          paymentMethod,
          couponCode: couponAppliedLabel || null,
          contactlessOtpEnabled,
          deliveryInstructions: generalInstructions || undefined,
          ecoDepositIncluded,
          tipAmount,
          vendorSlots: formattedSlots,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Checkout failed");
        setPlacingOrder(false);
        return;
      }

      sessionStorage.removeItem("ff_coupon");
      await refreshCart();
      toast.success(`Order #${data.orderNumber} placed!`);
      router.push(`/orders/${data.orderNumber}`);
    } catch {
      toast.error("Network error while placing order");
      setPlacingOrder(false);
    }
  };

  if (activeItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-headline-md font-bold text-on-surface">Nothing in Active Checkout Basket</h1>
        <p className="text-body-md text-on-surface-variant">
          Add produce from verified farms to proceed with 4-step cold-chain checkout.
        </p>
        <Link
          href="/shop"
          className="inline-flex px-6 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold"
        >
          Browse Produce
        </Link>
      </div>
    );
  }

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;
  const activePaymentLabel =
    paymentMethods.find((p) => p.method === paymentMethod)?.displayName || "Cash on Harvest Delivery";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      <CheckoutStepper
        step={step}
        itemCount={activeItems.reduce((s, i) => s + i.quantity, 0)}
        farmCount={farmGroups.length}
        onSelectStep={goToStep}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Active Wizard Step Content */}
        <div className="lg:col-span-8">
          {step === 1 && (
            <section className="bg-surface-container-lowest rounded-2xl p-6 sm:p-7 border border-outline-variant/30 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm font-bold text-primary flex items-center gap-2 text-lg">
                  <MapPin className="w-5 h-5" />
                  1. Household Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddressForm((v) => !v)}
                  className="text-label-sm font-bold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  {showAddressForm ? "Cancel New Address" : "Add Address"}
                </button>
              </div>

              {addresses.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={cn(
                        "p-4 rounded-xl border text-left transition-all space-y-1",
                        selectedAddressId === addr.id
                          ? "border-primary bg-secondary-container/25 shadow-sm"
                          : "border-outline-variant/40 bg-surface-container-low hover:border-outline"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-label-sm font-bold text-primary">
                          {addr.label}
                        </span>
                        {selectedAddressId === addr.id && <CheckCircle2 className="w-4 h-4 text-primary" />}
                      </div>
                      <p className="font-label-md font-bold text-on-surface">{addr.recipientName}</p>
                      <p className="text-body-sm text-on-surface-variant">
                        {addr.street}, {addr.area}, {addr.city}, {addr.district}
                      </p>
                      <p className="text-xs font-medium text-on-surface-variant">{addr.phone}</p>
                    </button>
                  ))}
                </div>
              )}

              {showAddressForm && (
                <form
                  onSubmit={handleSaveAddress}
                  className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      required
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Label (Home/Office)"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                    <input
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Recipient Name"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                    <input
                      required
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="Phone (+88017...)"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={deliveryAreaId}
                      onChange={(e) => setDeliveryAreaId(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    >
                      {deliveryAreas.map((da) => (
                        <option key={da.id} value={da.id}>
                          {da.name} ({da.district})
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="District"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                    <input
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Neighborhood / Sector"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City Zone"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                    <input
                      required
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="House / Road / Apartment"
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                    />
                  </div>
                  <input
                    value={addrInstructions}
                    onChange={(e) => setAddrInstructions(e.target.value)}
                    placeholder="Gate code or cold drop-off instructions (optional)"
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-body-sm"
                  />
                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-label-md font-bold"
                  >
                    {savingAddress ? "Saving..." : "Save & Use Address"}
                  </button>
                </form>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-outline-variant/25">
                <label className="flex items-center gap-2.5 text-body-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contactlessOtpEnabled}
                    onChange={(e) => setContactlessOtpEnabled(e.target.checked)}
                    className="rounded border-outline-variant accent-primary"
                  />
                  <span>Enable 4-Digit Contactless Cold-Handover OTP Verification</span>
                </label>

                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="px-6 py-3 rounded-xl bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  Continue to Farm Dispatch Windows <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <DispatchWindowsStep
              currency={currency}
              farmGroups={farmGroups}
              vendorSlots={vendorSlots}
              onSelectSlot={(farmId, opt) =>
                setVendorSlots((prev) => ({
                  ...prev,
                  [farmId]: {
                    slotType: opt.slotType,
                    slotLabel: opt.label,
                    window: opt.window,
                    note: prev[farmId]?.note || "",
                  },
                }))
              }
              onNoteChange={(farmId, note) =>
                setVendorSlots((prev) => ({
                  ...prev,
                  [farmId]: {
                    slotType: prev[farmId]?.slotType || "EXPRESS",
                    slotLabel: prev[farmId]?.slotLabel || DISPATCH_SLOT_OPTIONS[0].label,
                    window: prev[farmId]?.window || DISPATCH_SLOT_OPTIONS[0].window,
                    note,
                  },
                }))
              }
              generalInstructions={generalInstructions}
              onGeneralInstructionsChange={setGeneralInstructions}
              onBack={() => goToStep(1)}
              onNext={() => goToStep(3)}
            />
          )}

          {step === 3 && (
            <PaymentAndEcoStep
              currency={currency}
              paymentMethods={paymentMethods}
              selectedMethod={paymentMethod}
              onSelectMethod={setPaymentMethod}
              ecoDepositIncluded={ecoDepositIncluded}
              onToggleEcoDeposit={setEcoDepositIncluded}
              tipAmount={tipAmount}
              onSelectTip={setTipAmount}
              farmNames={farmGroups.map((g) => g.farm.name)}
              onBack={() => goToStep(2)}
              onNext={() => goToStep(4)}
            />
          )}

          {step === 4 && (
            <ReviewAndPlaceOrderStep
              currency={currency}
              selectedAddress={selectedAddress}
              contactlessOtpEnabled={contactlessOtpEnabled}
              generalInstructions={generalInstructions}
              farmGroups={farmGroups}
              vendorSlots={vendorSlots}
              paymentDisplayName={activePaymentLabel}
              ecoDepositIncluded={ecoDepositIncluded}
              tipAmount={tipAmount}
              grandTotal={grandTotal}
              placingOrder={placingOrder}
              onEditStep={(s) => goToStep(s)}
              onPlaceOrder={handlePlaceOrder}
            />
          )}
        </div>

        <CheckoutSidebar
          currency={currency}
          activeItems={activeItems}
          farmGroupsCount={farmGroups.length}
          subtotal={subtotal}
          deliveryFeeTotal={deliveryFeeTotal}
          discountAmount={discountAmount}
          ecoDeposit={ecoDeposit}
          tipAmount={tipAmount}
          taxRatePercent={taxRatePercent}
          taxAmount={taxAmount}
          grandTotal={grandTotal}
          couponCode={couponCode}
          couponAppliedLabel={couponAppliedLabel}
          onCouponInputChange={setCouponCode}
          onApplyCoupon={handleApplyCoupon}
          onRemoveCoupon={handleRemoveCoupon}
          step={step}
          placingOrder={placingOrder}
          canSubmit={Boolean(selectedAddressId)}
          onPlaceOrder={handlePlaceOrder}
        />
      </div>
    </div>
  );
}
