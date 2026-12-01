"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Truck,
  Sprout,
  ThermometerSnowflake,
  ShieldCheck,
  MapPin,
  XCircle,
  Loader2,
  Clock,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-providers";
import { formatCurrency, cn } from "@/lib/utils";

interface TrackingOrderProps {
  order: {
    id: string;
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    paymentMethod: string;
    subtotalAmount: number;
    deliveryFeeTotal: number;
    discountAmount: number;
    ecoDepositAmount: number;
    tipAmount: number;
    grandTotal: number;
    contactlessOtpEnabled: boolean;
    deliveryOtpCode: string | null;
    placedAt: string;
    shippingAddress: {
      recipientName?: string;
      phone?: string;
      street?: string;
      area?: string;
      city?: string;
      district?: string;
    };
    sellerOrders: {
      id: string;
      subOrderNumber: string;
      fulfillmentStatus: string;
      subtotalAmount: number;
      deliveryFee: number;
      farmerNetAmount: number;
      commissionRate: number;
      deliverySlotLabel: string | null;
      deliveryWindow: string | null;
      farm: { name: string; slug: string; district: string; hubName: string; farmerName: string };
      items: { id: string; productName: string; unitLabel: string; unitPrice: number; quantity: number; lineTotal: number }[];
      delivery: {
        trackingCode: string;
        status: string;
        courierProvider: string;
        driverName: string | null;
        driverPhone: string | null;
        vehicleCode: string | null;
        chamberTempCelsius: number | null;
        humidityPercent: number | null;
        events: { id: string; status: string; title: string; description: string | null; recordedAt: string }[];
      } | null;
    }[];
  };
}

const STEP_STAGES = [
  { key: "ORDER_PLACED", label: "Placed" },
  { key: "ORDER_CONFIRMED", label: "Harvesting" },
  { key: "PACKED", label: "Packed" },
  { key: "SHIPPED", label: "Cold Transit" },
  { key: "OUT_FOR_DELIVERY", label: "Arriving" },
  { key: "DELIVERED", label: "Delivered" },
];

export function OrderTrackingClient({ order: initialOrder }: TrackingOrderProps) {
  const router = useRouter();
  const { currency } = useApp();
  const [order, setOrder] = useState(initialOrder);
  const [cancelling, setCancelling] = useState(false);

  const totalGrowerNet = order.sellerOrders.reduce((s, so) => s + so.farmerNetAmount, 0);
  const canCancel = order.orderStatus === "ORDER_PLACED" || order.orderStatus === "ORDER_CONFIRMED";

  const handleCancelOrder = async () => {
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${order.orderNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL", reason: "Cancelled by customer before packing" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to cancel order");
      } else {
        setOrder((prev) => ({
          ...prev,
          orderStatus: "CANCELLED",
          sellerOrders: prev.sellerOrders.map((so) => ({ ...so, fulfillmentStatus: "CANCELLED" })),
        }));
        toast.success("Order cancelled and stock released");
        router.refresh();
      }
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      {/* Confirmation Header */}
      <div className="bg-primary text-on-primary rounded-3xl p-6 sm:p-8 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-label-sm font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {order.orderStatus === "CANCELLED"
                ? "Order Cancelled"
                : `Live Multi-Farm Order • ${order.orderStatus.replace(/_/g, " ")}`}
            </span>
          </div>
          <h1 className="font-headline-lg text-2xl sm:text-4xl font-extrabold text-white">
            Order #{order.orderNumber}
          </h1>
          <p className="text-body-md text-white/85">
            Direct grower payout ledger active:{" "}
            <strong className="text-secondary-fixed">{formatCurrency(totalGrowerNet, currency)}</strong>{" "}
            allocated directly to partner farms across {order.sellerOrders.length} split dispatches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {order.contactlessOtpEnabled && order.deliveryOtpCode && order.orderStatus !== "CANCELLED" && (
            <div className="bg-white/15 backdrop-blur-md rounded-2xl px-4 py-3 text-center">
              <p className="text-[11px] uppercase tracking-wider text-white/80 font-bold">Handover OTP</p>
              <p className="font-headline-md text-2xl font-extrabold text-secondary-fixed tracking-widest">
                {order.deliveryOtpCode}
              </p>
            </div>
          )}
          {canCancel && (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelOrder}
              className="px-4 py-2.5 rounded-xl bg-error text-on-error font-label-sm font-bold inline-flex items-center gap-1.5"
            >
              {cancelling ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
              Cancel Eligible Order
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30">
          <p className="text-label-sm text-on-surface-variant">Grand Total</p>
          <p className="font-headline-sm font-extrabold text-primary text-xl tabular-nums">
            {formatCurrency(order.grandTotal, currency)}
          </p>
          <p className="text-xs text-on-surface-variant">{order.paymentMethod.replace(/_/g, " ")}</p>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30">
          <p className="text-label-sm text-on-surface-variant">Payment Settlement</p>
          <p className="font-headline-sm font-extrabold text-on-surface text-xl">{order.paymentStatus}</p>
          <p className="text-xs text-secondary font-semibold">Protected Checkout</p>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30">
          <p className="text-label-sm text-on-surface-variant">Farm Sub-Orders</p>
          <p className="font-headline-sm font-extrabold text-primary text-xl">{order.sellerOrders.length}</p>
          <p className="text-xs text-on-surface-variant">Simultaneous Harvests</p>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30">
          <p className="text-label-sm text-on-surface-variant">Deliver To</p>
          <p className="font-label-md font-bold text-on-surface truncate">
            {order.shippingAddress.recipientName}
          </p>
          <p className="text-xs text-on-surface-variant truncate">
            {order.shippingAddress.area}, {order.shippingAddress.district}
          </p>
        </div>
      </div>

      {/* Multi-Farm Fulfillment Pipelines */}
      <div className="space-y-6">
        {order.sellerOrders.map((so) => {
          const currentIdx = STEP_STAGES.findIndex((s) => s.key === so.fulfillmentStatus);
          const resolvedIdx =
            so.fulfillmentStatus === "PREPARING"
              ? 1
              : so.fulfillmentStatus === "READY_FOR_DELIVERY"
              ? 2
              : currentIdx;

          return (
            <div
              key={so.id}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm"
            >
              {/* Suborder Header */}
              <div className="p-5 bg-surface-container-low/70 border-b border-outline-variant/25 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sprout className="w-5 h-5 text-primary" />
                    <Link
                      href={`/farms/${so.farm.slug}`}
                      className="font-headline-sm font-bold text-on-surface hover:text-primary"
                    >
                      {so.farm.name}
                    </Link>
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">
                      {so.fulfillmentStatus.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    Suborder #{so.subOrderNumber} • {so.farm.hubName} • Slot:{" "}
                    {so.deliverySlotLabel || "Morning Cold Drop"} ({so.deliveryWindow || "08:00 AM - 11:00 AM"})
                  </p>
                </div>

                {so.delivery && (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="px-3 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/30 font-bold text-primary">
                      Tracking: {so.delivery.trackingCode}
                    </span>
                    {so.delivery.chamberTempCelsius !== null && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary-container/40 text-primary font-bold">
                        <ThermometerSnowflake className="w-3.5 h-3.5" />
                        {so.delivery.chamberTempCelsius}°C Cold Box
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Visual Progress Bar */}
              {so.fulfillmentStatus !== "CANCELLED" && (
                <div className="p-5 border-b border-outline-variant/20">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {STEP_STAGES.map((stage, idx) => {
                      const active = resolvedIdx >= idx;
                      return (
                        <div key={stage.key} className="space-y-1.5 text-center">
                          <div
                            className={cn(
                              "h-2 rounded-full transition-colors",
                              active ? "bg-secondary" : "bg-surface-container"
                            )}
                          />
                          <p
                            className={cn(
                              "text-[11px] font-bold",
                              active ? "text-primary" : "text-on-surface-variant"
                            )}
                          >
                            {stage.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Items + Telemetry Events */}
              <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-2.5">
                  <h3 className="text-label-md font-bold text-on-surface flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-primary" />
                    Items From {so.farm.name}
                  </h3>
                  <div className="divide-y divide-outline-variant/20 bg-surface-container-low rounded-xl px-4">
                    {so.items.map((item) => (
                      <div key={item.id} className="py-3 flex items-center justify-between text-body-sm">
                        <div>
                          <p className="font-bold text-on-surface">{item.productName}</p>
                          <p className="text-xs text-on-surface-variant">
                            {item.quantity} × {item.unitLabel} ({formatCurrency(item.unitPrice, currency)})
                          </p>
                        </div>
                        <span className="font-bold text-primary tabular-nums">
                          {formatCurrency(item.lineTotal, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-secondary font-semibold flex items-center gap-1.5 pt-1">
                    <ShieldCheck className="w-4 h-4" />
                    Direct Farm Settlement ({100 - so.commissionRate}% share):{" "}
                    {formatCurrency(so.farmerNetAmount, currency)}
                  </p>
                </div>

                <div className="lg:col-span-5 space-y-2.5">
                  <h3 className="text-label-md font-bold text-on-surface flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-primary" />
                    Cold-Chain Courier Telemetry
                  </h3>
                  {so.delivery?.driverName && (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-0.5">
                      <p className="font-bold text-on-surface">
                        Driver: {so.delivery.driverName} ({so.delivery.vehicleCode || "Cold Van"})
                      </p>
                      {so.delivery.driverPhone && <p className="text-on-surface-variant">Contact: {so.delivery.driverPhone}</p>}
                    </div>
                  )}
                  <div className="space-y-2">
                    {(so.delivery?.events || []).map((ev) => (
                      <div key={ev.id} className="flex items-start gap-2.5 text-xs">
                        <Clock className="w-3.5 h-3.5 text-secondary shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-on-surface">{ev.title}</p>
                          {ev.description && <p className="text-on-surface-variant">{ev.description}</p>}
                          <p className="text-[11px] text-on-surface-variant/75">
                            {new Date(ev.recordedAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Shipping Card */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-body-sm">
          <MapPin className="w-5 h-5 text-primary shrink-0" />
          <div>
            <p className="font-bold">
              {order.shippingAddress.recipientName} • {order.shippingAddress.phone}
            </p>
            <p className="text-on-surface-variant">
              {order.shippingAddress.street}, {order.shippingAddress.area}, {order.shippingAddress.city},{" "}
              {order.shippingAddress.district}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/customer" className="px-4 py-2 rounded-xl bg-surface-container text-primary font-label-sm font-bold">
            Customer Account
          </Link>
          <Link href="/shop" className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-sm font-bold">
            Order More Produce
          </Link>
        </div>
      </div>
    </div>
  );
}
