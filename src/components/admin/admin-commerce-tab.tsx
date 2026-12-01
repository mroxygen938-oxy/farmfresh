"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CurrencyCode, formatCurrency, cn } from "@/lib/utils";
import { CheckCircle2, Plus, Trash2, ThermometerSnowflake, Truck } from "lucide-react";

export interface AdminCustomerRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  orderCount: number;
  totalSpent: number;
}

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  farmName: string;
  categoryName: string;
  price: number;
  status: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  stockQty: number;
}

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  bengaliName: string | null;
  terroirOrigin: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  grandTotal: number;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  placedAt: string;
}

export interface AdminDeliveryRow {
  id: string;
  trackingCode: string;
  status: string;
  driverName: string | null;
  vehicleCode: string | null;
  chamberTempCelsius: number | null;
  orderNumber: string;
  subOrderNumber: string;
  farmName: string;
}

export interface AdminPayoutRow {
  id: string;
  payoutNumber: string;
  farmName: string;
  amount: number;
  method: string;
  status: string;
  externalReference: string | null;
  requestedAt: string;
}

export interface AdminCouponRow {
  id: string;
  code: string;
  title: string;
  discountType: string;
  discountValue: number;
  minPurchaseAmount: number;
  usedCount: number;
  isActive: boolean;
}

export interface AdminReviewRow {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  status: string;
  productName: string;
  customerName: string;
}

export function AdminCustomersPanel({ initialCustomers, currency }: { initialCustomers: AdminCustomerRow[]; currency: CurrencyCode }) {
  const [customers, setCustomers] = useState(initialCustomers);

  const toggleStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status: nextStatus }),
    });
    if (res.ok) {
      setCustomers((prev) => prev.map((c) => (c.userId === userId ? { ...c, status: nextStatus } : c)));
      toast.success(`Customer account ${nextStatus.toLowerCase()}`);
    } else {
      toast.error("Permission denied or update failed");
    }
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-surface-container-low font-bold">
          <tr>
            <th className="p-3.5">Customer</th>
            <th className="p-3.5">Phone</th>
            <th className="p-3.5">Orders</th>
            <th className="p-3.5">Total Spent</th>
            <th className="p-3.5">Status</th>
            <th className="p-3.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/20">
          {customers.map((c) => (
            <tr key={c.id}>
              <td className="p-3.5">
                <p className="font-bold">{c.name}</p>
                <p className="text-on-surface-variant">{c.email}</p>
              </td>
              <td className="p-3.5">{c.phone || "—"}</td>
              <td className="p-3.5 font-semibold">{c.orderCount}</td>
              <td className="p-3.5 font-bold text-primary">{formatCurrency(c.totalSpent, currency)}</td>
              <td className="p-3.5">
                <span className={cn("px-2 py-0.5 rounded-full font-bold", c.status === "ACTIVE" ? "bg-secondary-container text-on-secondary-container" : "bg-error-container text-error")}>
                  {c.status}
                </span>
              </td>
              <td className="p-3.5 text-right">
                <button type="button" onClick={() => toggleStatus(c.userId, c.status)} className="px-3 py-1 rounded-lg border font-bold">
                  {c.status === "ACTIVE" ? "Suspend" : "Activate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminCatalogPanel({
  initialProducts,
  initialCategories,
  currency,
}: {
  initialProducts: AdminProductRow[];
  initialCategories: AdminCategoryRow[];
  currency: CurrencyCode;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [catName, setCatName] = useState("");
  const [catBn, setCatBn] = useState("");
  const [catTerroir, setCatTerroir] = useState("");

  const patchProduct = async (productId: string, body: Record<string, unknown>) => {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, ...body }),
    });
    if (res.ok) {
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...body } : p)));
      toast.success("Product updated");
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: catName, bengaliName: catBn, terroirOrigin: catTerroir }),
    });
    const data = await res.json();
    if (res.ok) {
      setCategories((prev) => [...prev, { ...data.category, productCount: 0 }]);
      setCatName("");
      setCatBn("");
      setCatTerroir("");
      toast.success("Category created");
    } else {
      toast.error(data.error || "Failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold">Add Botanical / Produce Category</h3>
        <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Name (e.g. Citrus & Spice)" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <input value={catBn} onChange={(e) => setCatBn(e.target.value)} placeholder="Bengali label (সাতকরা)" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <input value={catTerroir} onChange={(e) => setCatTerroir(e.target.value)} placeholder="Terroir Origin (Sylhet Hills)" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center gap-1">
            <Plus className="w-4 h-4" /> Add Category
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span key={c.id} className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/30 text-xs font-semibold">
              {c.name} {c.bengaliName ? `(${c.bengaliName})` : ""} • {c.productCount}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-container-low font-bold">
            <tr>
              <th className="p-3.5">Produce</th>
              <th className="p-3.5">Farm & Category</th>
              <th className="p-3.5">Price</th>
              <th className="p-3.5">Stock</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Curation Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="p-3.5 font-bold">
                  <Link href={`/products/${p.slug}`} className="hover:text-primary">{p.name}</Link>
                </td>
                <td className="p-3.5 text-on-surface-variant">{p.farmName} • {p.categoryName}</td>
                <td className="p-3.5 font-bold text-primary">{formatCurrency(p.price, currency)}</td>
                <td className="p-3.5">{p.stockQty}</td>
                <td className="p-3.5">{p.status}</td>
                <td className="p-3.5 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => patchProduct(p.id, { isFeatured: !p.isFeatured })}
                    className={cn("px-2.5 py-1 rounded-lg border font-bold", p.isFeatured && "bg-secondary-container text-on-secondary-container")}
                  >
                    {p.isFeatured ? "Featured" : "Feature"}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchProduct(p.id, { status: p.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })}
                    className="px-2.5 py-1 rounded-lg border font-bold"
                  >
                    {p.status === "ACTIVE" ? "Suspend" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminOrdersLogisticsPanel({
  initialOrders,
  initialDeliveries,
  currency,
}: {
  initialOrders: AdminOrderRow[];
  initialDeliveries: AdminDeliveryRow[];
  currency: CurrencyCode;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [deliveries, setDeliveries] = useState(initialDeliveries);

  const handleDeliveryUpdate = async (deliveryId: string, status: string, chamberTempCelsius?: number) => {
    const res = await fetch("/api/admin/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryId, status, chamberTempCelsius }),
    });
    if (res.ok) {
      setDeliveries((prev) => prev.map((d) => (d.id === deliveryId ? { ...d, status } : d)));
      toast.success(`Cold dispatch updated to ${status.replace(/_/g, " ")}${status === "DELIVERED" ? " — Grower funds unlocked!" : ""}`);
    } else {
      const err = await res.json();
      toast.error(err.error || "Update failed");
    }
  };

  const handleMarkPaid = async (orderId: string) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, paymentStatus: "PAID" }),
    });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: "PAID" } : o)));
      toast.success("Payment verified and marked PAID");
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold flex items-center gap-2">
          <Truck className="w-5 h-5 text-primary" /> Cold-Transit Fleet & Dispatch Queue
        </h3>
        <div className="space-y-2.5">
          {deliveries.map((d) => (
            <div key={d.id} className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-primary">{d.trackingCode}</span>
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-bold">
                    {d.status}
                  </span>
                  {d.chamberTempCelsius !== null && (
                    <span className="inline-flex items-center gap-1 text-secondary font-bold">
                      <ThermometerSnowflake className="w-3.5 h-3.5" /> {d.chamberTempCelsius}°C
                    </span>
                  )}
                </div>
                <p className="text-on-surface-variant mt-0.5">
                  Order #{d.orderNumber} • Suborder {d.subOrderNumber} ({d.farmName}) • Driver: {d.driverName || "Assigning"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {d.status !== "DELIVERED" && (
                  <>
                    <button type="button" onClick={() => handleDeliveryUpdate(d.id, "IN_TRANSIT", 4.3)} className="px-2.5 py-1 rounded-lg bg-surface-container font-bold">
                      In Transit
                    </button>
                    <button type="button" onClick={() => handleDeliveryUpdate(d.id, "OUT_FOR_DELIVERY", 4.5)} className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold">
                      Out For Delivery
                    </button>
                    <button type="button" onClick={() => handleDeliveryUpdate(d.id, "DELIVERED", 4.4)} className="px-3 py-1 rounded-lg bg-primary text-on-primary font-bold">
                      Mark Delivered (Release Funds)
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-container-low font-bold">
            <tr>
              <th className="p-3.5">Order #</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Total</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5">Order Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="p-3.5 font-bold text-primary">
                  <Link href={`/orders/${o.orderNumber}`} className="hover:underline">#{o.orderNumber}</Link>
                </td>
                <td className="p-3.5">{o.customerName}</td>
                <td className="p-3.5 font-bold">{formatCurrency(o.grandTotal, currency)}</td>
                <td className="p-3.5">{o.paymentMethod} ({o.paymentStatus})</td>
                <td className="p-3.5 font-semibold">{o.orderStatus.replace(/_/g, " ")}</td>
                <td className="p-3.5 text-right space-x-2">
                  {o.paymentStatus !== "PAID" && (
                    <button type="button" onClick={() => handleMarkPaid(o.id)} className="px-2.5 py-1 rounded-lg bg-secondary-container font-bold">
                      Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminFinancePromoPanel({
  initialPayouts,
  initialCoupons,
  initialReviews,
  currency,
}: {
  initialPayouts: AdminPayoutRow[];
  initialCoupons: AdminCouponRow[];
  initialReviews: AdminReviewRow[];
  currency: CurrencyCode;
}) {
  const [payouts, setPayouts] = useState(initialPayouts);
  const [coupons, setCoupons] = useState(initialCoupons);
  const [reviews, setReviews] = useState(initialReviews);
  const [extRefs, setExtRefs] = useState<Record<string, string>>({});

  // New coupon fields
  const [cCode, setCCode] = useState("");
  const [cTitle, setCTitle] = useState("");
  const [cType, setCType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [cVal, setCVal] = useState("10");
  const [cMin, setCMin] = useState("500");

  const handlePayoutUpdate = async (payoutId: string, status: "APPROVED" | "PAID" | "REJECTED") => {
    const ext = extRefs[payoutId] || `BKASH-${Date.now().toString().slice(-6)}`;
    const res = await fetch("/api/admin/payouts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payoutId,
        status,
        externalReference: status === "PAID" ? ext : undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPayouts((prev) =>
        prev.map((p) => (p.id === payoutId ? { ...p, status, externalReference: status === "PAID" ? ext : p.externalReference } : p))
      );
      toast.success(`Payout updated to ${status}`);
    } else {
      toast.error(data.error || "Payout update failed");
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: cCode,
        title: cTitle,
        discountType: cType,
        discountValue: Number(cVal),
        minPurchaseAmount: Number(cMin),
        isActive: true,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCoupons((prev) => [{ ...data.coupon, discountValue: Number(data.coupon.discountValue), minPurchaseAmount: Number(data.coupon.minPurchaseAmount), usedCount: 0 }, ...prev]);
      setCCode("");
      setCTitle("");
      toast.success("Coupon created");
    } else {
      toast.error(data.error || "Failed");
    }
  };

  const handleToggleCoupon = async (id: string, isActive: boolean) => {
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !isActive }),
    });
    if (res.ok) {
      setCoupons((prev) => prev.map((c) => (c.id === id ? { ...c, isActive: !isActive } : c)));
    }
  };

  const handleModerateReview = async (reviewId: string, status: "PUBLISHED" | "HIDDEN") => {
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId, status }),
    });
    if (res.ok) {
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, status } : r)));
      toast.success(`Review ${status.toLowerCase()}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Payout Clearinghouse */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold text-primary">85% Grower Payout Clearinghouse</h3>
        {payouts.length === 0 ? (
          <p className="text-xs text-on-surface-variant">No farmer payout requests yet.</p>
        ) : (
          <div className="space-y-3">
            {payouts.map((py) => (
              <div key={py.id} className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-on-surface">{py.payoutNumber} • {py.farmName}</p>
                  <p className="text-on-surface-variant">
                    {formatCurrency(py.amount, currency)} via {py.method} • Status: <strong>{py.status}</strong>
                    {py.externalReference ? ` • Ref: ${py.externalReference}` : ""}
                  </p>
                </div>
                {py.status !== "PAID" && py.status !== "REJECTED" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={extRefs[py.id] || ""}
                      onChange={(e) => setExtRefs((prev) => ({ ...prev, [py.id]: e.target.value }))}
                      placeholder="Transfer Txn ID"
                      className="px-2.5 py-1 rounded-lg bg-surface-container-lowest border text-xs w-36"
                    />
                    {py.status === "REQUESTED" && (
                      <button type="button" onClick={() => handlePayoutUpdate(py.id, "APPROVED")} className="px-2.5 py-1 rounded-lg bg-secondary-container font-bold">
                        Approve
                      </button>
                    )}
                    <button type="button" onClick={() => handlePayoutUpdate(py.id, "PAID")} className="px-2.5 py-1 rounded-lg bg-primary text-on-primary font-bold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Paid
                    </button>
                    <button type="button" onClick={() => handlePayoutUpdate(py.id, "REJECTED")} className="px-2.5 py-1 rounded-lg bg-error-container text-error font-bold">
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Coupons */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold">Marketplace Coupons</h3>
        <form onSubmit={handleCreateCoupon} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
          <input required value={cCode} onChange={(e) => setCCode(e.target.value.toUpperCase())} placeholder="CODE" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs uppercase" />
          <input required value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="Campaign Title" className="sm:col-span-2 px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <select value={cType} onChange={(e) => setCType(e.target.value as typeof cType)} className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs">
            <option value="PERCENTAGE">% Off</option>
            <option value="FIXED_AMOUNT">Fixed ৳ Off</option>
          </select>
          <input type="number" required value={cVal} onChange={(e) => setCVal(e.target.value)} placeholder="Val" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <button type="submit" className="px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold">Add Coupon</button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {coupons.map((cp) => (
            <div key={cp.id} className="p-3 rounded-xl bg-surface-container-low border flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-primary">{cp.code} ({cp.discountType === "PERCENTAGE" ? `${cp.discountValue}%` : formatCurrency(cp.discountValue, currency)})</p>
                <p className="text-on-surface-variant">{cp.title} • Used: {cp.usedCount}</p>
              </div>
              <button type="button" onClick={() => handleToggleCoupon(cp.id, cp.isActive)} className="px-2.5 py-1 rounded border font-bold">
                {cp.isActive ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Review Moderation */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
        <h3 className="font-headline-sm font-bold">Customer Review Moderation</h3>
        {reviews.map((r) => (
          <div key={r.id} className="p-3 rounded-xl bg-surface-container-low flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-bold">{r.productName} • {r.rating}★ by {r.customerName} ({r.status})</p>
              <p className="text-on-surface-variant">{r.comment}</p>
            </div>
            <div className="flex gap-2">
              {r.status !== "PUBLISHED" && (
                <button type="button" onClick={() => handleModerateReview(r.id, "PUBLISHED")} className="px-2.5 py-1 rounded bg-secondary-container font-bold">Publish</button>
              )}
              {r.status !== "HIDDEN" && (
                <button type="button" onClick={() => handleModerateReview(r.id, "HIDDEN")} className="px-2.5 py-1 rounded bg-error-container text-error font-bold inline-flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> Hide
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
