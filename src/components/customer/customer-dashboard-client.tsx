"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Package,
  RefreshCw,
  MapPin,
  Heart,
  Star,
  Bell,
  User,
  Sprout,
  Pause,
  Play,
  SkipForward,
  XCircle,
  Plus,
  Trash2,
  CheckCircle2,
  Truck,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatCurrency } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface CustomerOrderView {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  grandTotal: number;
  placedAt: string;
  sellerOrders: {
    id: string;
    subOrderNumber: string;
    fulfillmentStatus: string;
    farmName: string;
    farmSlug: string;
    itemCount: number;
    trackingCode?: string | null;
  }[];
}

interface SubscriptionView {
  id: string;
  title: string;
  subtitle: string | null;
  frequency: string;
  status: string;
  deliveryDay: string;
  deliveryTimeSlot: string;
  discountPercent: number;
  estimatedBoxTotal: number;
  nextDispatchDate: string;
  bannerImage: string | null;
  originSummary: string | null;
  items: { id: string; productName: string; quantity: number; unitLabel: string }[];
}

interface AddressView {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  district: string;
  city: string;
  area: string;
  street: string;
  isDefault: boolean;
}

interface WishlistProductView {
  id: string;
  name: string;
  slug: string;
  price: number;
  unitWeightLabel: string;
  imageUrl: string;
  farmName: string;
}

interface FollowedFarmView {
  id: string;
  name: string;
  slug: string;
  district: string;
  profileImage: string | null;
  averageRating: number;
}

interface CustomerDashboardProps {
  profile: {
    name: string;
    email: string;
    phone: string | null;
    image: string | null;
    memberSince: string;
    preferredDeliveryZone: string | null;
    dietaryPreferences: string | null;
    whatsappAlerts: boolean;
    smsAlerts: boolean;
    coldChainAlerts: boolean;
  };
  orders: CustomerOrderView[];
  subscriptions: SubscriptionView[];
  addresses: AddressView[];
  wishlistProducts: WishlistProductView[];
  followedFarms: FollowedFarmView[];
  reviews: { id: string; productName: string; productSlug: string; rating: number; comment: string; createdAt: string }[];
  notifications: { id: string; category: string; title: string; message: string; linkUrl: string | null; isRead: boolean; createdAt: string }[];
  boxCandidateProducts: { id: string; name: string; price: number; unitWeightLabel: string }[];
}

type TabKey = "overview" | "orders" | "subscriptions" | "addresses" | "wishlist" | "profile";

export function CustomerDashboardClient({
  profile: initialProfile,
  orders,
  subscriptions: initialSubs,
  addresses: initialAddresses,
  wishlistProducts: initialWishlist,
  followedFarms,
  reviews,
  notifications: initialNotifications,
  boxCandidateProducts,
}: CustomerDashboardProps) {
  const router = useRouter();
  const { currency, addToCart, toggleWishlist } = useApp();

  const [tab, setTab] = useState<TabKey>("overview");
  const [subscriptions, setSubscriptions] = useState(initialSubs);
  const [addresses, setAddresses] = useState(initialAddresses);
  const [wishlist, setWishlist] = useState(initialWishlist);
  const [notifications, setNotifications] = useState(initialNotifications);

  // Order filter
  const [orderFilter, setOrderFilter] = useState("ALL");

  // New subscription builder
  const [showBoxBuilder, setShowBoxBuilder] = useState(false);
  const [boxTitle, setBoxTitle] = useState("Custom Weekly Harvest Box");
  const [boxFrequency, setBoxFrequency] = useState<"WEEKLY" | "BIWEEKLY" | "MONTHLY">("WEEKLY");
  const [boxDay, setBoxDay] = useState("Friday");
  const [selectedBoxProdIds, setSelectedBoxProdIds] = useState<string[]>(
    boxCandidateProducts.slice(0, 3).map((p) => p.id)
  );

  // New Address state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState(initialProfile.name);
  const [addrPhone, setAddrPhone] = useState(initialProfile.phone || "+88017");
  const [addrDistrict, setAddrDistrict] = useState("Dhaka");
  const [addrCity, setAddrCity] = useState("Dhaka North");
  const [addrArea, setAddrArea] = useState("");
  const [addrStreet, setAddrStreet] = useState("");

  // Profile form state
  const [profName, setProfName] = useState(initialProfile.name);
  const [profPhone, setProfPhone] = useState(initialProfile.phone || "");
  const [profZone, setProfZone] = useState(initialProfile.preferredDeliveryZone || "Dhaka Metropolitan");
  const [profDietary, setProfDietary] = useState(initialProfile.dietaryPreferences || "");
  const [whatsappAlerts, setWhatsappAlerts] = useState(initialProfile.whatsappAlerts);
  const [coldChainAlerts, setColdChainAlerts] = useState(initialProfile.coldChainAlerts);
  const [savingProfile, setSavingProfile] = useState(false);

  const totalSpend = useMemo(
    () => orders.filter((o) => o.orderStatus !== "CANCELLED").reduce((s, o) => s + o.grandTotal, 0),
    [orders]
  );
  const activeSubsCount = subscriptions.filter((s) => s.status === "ACTIVE").length;
  const activeOrders = orders.filter(
    (o) => !["DELIVERED", "CANCELLED", "REFUNDED"].includes(o.orderStatus)
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === "ALL") return orders;
    return orders.filter((o) => o.orderStatus === orderFilter);
  }, [orders, orderFilter]);

  const handleSubAction = async (
    id: string,
    action: "PAUSE" | "RESUME" | "CANCEL" | "SKIP_NEXT"
  ) => {
    const res = await fetch("/api/customer/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not update subscription");
    } else {
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                status: data.subscription.status,
                nextDispatchDate: data.subscription.nextDispatchDate,
              }
            : s
        )
      );
      toast.success(`Subscription ${action.toLowerCase().replace(/_/g, " ")} completed`);
    }
  };

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/customer/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: boxTitle,
        frequency: boxFrequency,
        deliveryDay: boxDay,
        productIds: selectedBoxProdIds,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not create subscription");
    } else {
      toast.success("Custom harvest subscription activated!");
      setShowBoxBuilder(false);
      router.refresh();
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/customer/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: addrLabel,
        recipientName: addrName,
        phone: addrPhone,
        district: addrDistrict,
        city: addrCity,
        area: addrArea,
        street: addrStreet,
        isDefault: addresses.length === 0,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not save address");
    } else {
      setAddresses((prev) => [data.address, ...prev]);
      setShowAddrForm(false);
      setAddrArea("");
      setAddrStreet("");
      toast.success("Address saved");
    }
  };

  const handleSetDefaultAddress = async (id: string) => {
    const res = await fetch("/api/customer/addresses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ setDefaultId: id }),
    });
    if (res.ok) {
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
      toast.success("Default address updated");
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const res = await fetch(`/api/customer/addresses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      toast.success("Address removed");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profName,
          phone: profPhone,
          preferredDeliveryZone: profZone,
          dietaryPreferences: profDietary,
          whatsappAlerts,
          coldChainAlerts,
        }),
      });
      if (res.ok) {
        toast.success("Household preferences updated");
      } else {
        toast.error("Failed to update profile");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMarkAllRead = async () => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-8 space-y-8">
      {/* Patron Dossier Header */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-outline-variant/30 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <img
            src={initialProfile.image || "/images/stitch/img_811727740b01.jpg"}
            alt={initialProfile.name}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-secondary-container"
          />
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
              Verified Harvest Patron
            </span>
            <h1 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-on-surface mt-1">
              {profName}
            </h1>
            <p className="text-body-sm text-on-surface-variant">
              {initialProfile.email} • Zone: {profZone}
            </p>
          </div>
        </div>

        {/* 4 KPI Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-surface-container-low rounded-2xl p-3.5 text-center border border-outline-variant/20">
            <p className="font-headline-sm font-extrabold text-primary text-lg tabular-nums">
              {formatCurrency(totalSpend, currency)}
            </p>
            <p className="text-[11px] text-on-surface-variant">Direct Farm Spend</p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-3.5 text-center border border-outline-variant/20">
            <p className="font-headline-sm font-extrabold text-primary text-lg">{orders.length}</p>
            <p className="text-[11px] text-on-surface-variant">Total Orders</p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-3.5 text-center border border-outline-variant/20">
            <p className="font-headline-sm font-extrabold text-secondary text-lg">{activeSubsCount}</p>
            <p className="text-[11px] text-on-surface-variant">Active Boxes</p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-3.5 text-center border border-outline-variant/20">
            <p className="font-headline-sm font-extrabold text-primary text-lg">{wishlist.length}</p>
            <p className="text-[11px] text-on-surface-variant">Saved Favorites</p>
          </div>
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { key: "overview" as const, label: "Overview & Tracking", icon: Truck },
          { key: "orders" as const, label: `Orders (${orders.length})`, icon: Package },
          { key: "subscriptions" as const, label: `Subscriptions (${subscriptions.length})`, icon: RefreshCw },
          { key: "addresses" as const, label: `Addresses (${addresses.length})`, icon: MapPin },
          { key: "wishlist" as const, label: `Wishlist & Farms (${wishlist.length})`, icon: Heart },
          { key: "profile" as const, label: "Profile & Alerts", icon: User },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "px-4 py-2.5 rounded-xl text-label-md font-bold inline-flex items-center gap-2 whitespace-nowrap border transition-all",
              tab === item.key
                ? "bg-primary text-on-primary border-primary shadow-sm"
                : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/30 hover:text-on-surface"
            )}
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            {/* Active Orders */}
            <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm font-bold text-on-surface flex items-center gap-2">
                  <Truck className="w-5 h-5 text-primary" />
                  Live Delivery Pipelines
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("orders")}
                  className="text-label-sm font-bold text-primary hover:underline"
                >
                  All Orders →
                </button>
              </div>
              {activeOrders.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">
                  No active deliveries right now.{" "}
                  <Link href="/shop" className="text-primary font-bold hover:underline">
                    Order morning produce →
                  </Link>
                </p>
              ) : (
                activeOrders.map((ord) => (
                  <div key={ord.id} className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/orders/${ord.orderNumber}`}
                          className="font-headline-sm font-bold text-primary hover:underline"
                        >
                          Order #{ord.orderNumber}
                        </Link>
                        <p className="text-xs text-on-surface-variant">
                          {new Date(ord.placedAt).toLocaleDateString()} • {formatCurrency(ord.grandTotal, currency)}
                        </p>
                      </div>
                      <Link
                        href={`/orders/${ord.orderNumber}`}
                        className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold"
                      >
                        Live Track
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ord.sellerOrders.map((so) => (
                        <span
                          key={so.id}
                          className="px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold"
                        >
                          {so.farmName}: {so.fulfillmentStatus.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Active Subscriptions Preview */}
            <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm font-bold text-on-surface">Standing Harvest Boxes</h2>
                <button
                  type="button"
                  onClick={() => setTab("subscriptions")}
                  className="text-label-sm font-bold text-primary hover:underline"
                >
                  Manage Boxes →
                </button>
              </div>
              {subscriptions.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">No recurring harvest boxes yet.</p>
              ) : (
                subscriptions.slice(0, 2).map((sub) => (
                  <div key={sub.id} className="p-4 rounded-xl bg-surface-container-low flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-label-md font-bold text-on-surface">{sub.title}</p>
                      <p className="text-xs text-on-surface-variant">
                        {sub.frequency} ({sub.deliveryDay} {sub.deliveryTimeSlot}) • Status: <strong>{sub.status}</strong>
                      </p>
                    </div>
                    <span className="font-headline-sm font-extrabold text-primary">
                      {formatCurrency(sub.estimatedBoxTotal, currency)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Notifications & Reviews */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-sm font-bold text-on-surface flex items-center gap-2 text-base">
                  <Bell className="w-4 h-4 text-primary" />
                  Alerts
                </h3>
                <button type="button" onClick={handleMarkAllRead} className="text-xs font-bold text-primary hover:underline">
                  Mark all read
                </button>
              </div>
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">All caught up!</p>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className={cn(
                        "p-3 rounded-xl border text-xs space-y-0.5",
                        n.isRead ? "bg-surface-container-low/60 border-outline-variant/20" : "bg-secondary-container/25 border-secondary/30"
                      )}
                    >
                      <p className="font-bold text-on-surface">{n.title}</p>
                      <p className="text-on-surface-variant">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
              <h3 className="font-headline-sm font-bold text-on-surface flex items-center gap-2 text-base">
                <Star className="w-4 h-4 text-amber-500" />
                My Recent Reviews ({reviews.length})
              </h3>
              {reviews.slice(0, 3).map((r) => (
                <div key={r.id} className="text-xs border-b border-outline-variant/20 pb-2 last:border-b-0">
                  <Link href={`/products/${r.productSlug}`} className="font-bold text-primary hover:underline">
                    {r.productName} ({r.rating}★)
                  </Link>
                  <p className="text-on-surface-variant line-clamp-2">{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ORDERS */}
      {tab === "orders" && (
        <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline-sm font-bold text-on-surface">Order History</h2>
            <select
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="ORDER_PLACED">Placed</option>
              <option value="ORDER_CONFIRMED">Confirmed</option>
              <option value="SHIPPED">In Cold Transit</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-headline-sm font-bold text-primary">#{ord.orderNumber}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">
                      {ord.orderStatus.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-on-surface-variant">{ord.paymentStatus}</span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    {new Date(ord.placedAt).toLocaleString()} • {ord.sellerOrders.length} farm shipments
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-headline-sm font-extrabold text-on-surface tabular-nums">
                    {formatCurrency(ord.grandTotal, currency)}
                  </span>
                  <Link
                    href={`/orders/${ord.orderNumber}`}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold"
                  >
                    Track & Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SUBSCRIPTIONS */}
      {tab === "subscriptions" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-sm font-bold text-on-surface">Standing Weekly Harvest Boxes (15% Savings)</h2>
            <button
              type="button"
              onClick={() => setShowBoxBuilder((v) => !v)}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-label-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {showBoxBuilder ? "Close Builder" : "Create Custom Harvest Box"}
            </button>
          </div>

          {showBoxBuilder && (
            <form onSubmit={handleCreateSubscription} className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  required
                  value={boxTitle}
                  onChange={(e) => setBoxTitle(e.target.value)}
                  placeholder="Box Name"
                  className="px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                />
                <select
                  value={boxFrequency}
                  onChange={(e) => setBoxFrequency(e.target.value as typeof boxFrequency)}
                  className="px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                >
                  <option value="WEEKLY">Weekly</option>
                  <option value="BIWEEKLY">Bi-Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                </select>
                <select
                  value={boxDay}
                  onChange={(e) => setBoxDay(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                >
                  {["Tuesday", "Thursday", "Friday", "Saturday"].map((d) => (
                    <option key={d} value={d}>
                      Every {d} Dawn
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                {boxCandidateProducts.map((p) => {
                  const selected = selectedBoxProdIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSelectedBoxProdIds((prev) =>
                          selected ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                        )
                      }
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-semibold border",
                        selected ? "bg-secondary text-on-secondary border-secondary" : "bg-surface-container-low border-outline-variant/30"
                      )}
                    >
                      {p.name} ({formatCurrency(p.price, currency)})
                    </button>
                  );
                })}
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-label-md font-bold">
                Activate 15% Off Subscription
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {subscriptions.map((sub) => (
              <div key={sub.id} className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/30 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="h-36 bg-surface-container relative">
                    <img
                      src={sub.bannerImage || "/images/stitch/img_1fec337dc073.jpg"}
                      alt={sub.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-surface-container-lowest/95 text-primary text-xs font-bold">
                      {sub.status}
                    </span>
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-headline-sm font-bold text-on-surface">{sub.title}</h3>
                        <p className="text-xs text-on-surface-variant">{sub.originSummary}</p>
                      </div>
                      <span className="font-headline-sm font-extrabold text-primary tabular-nums">
                        {formatCurrency(sub.estimatedBoxTotal, currency)}
                      </span>
                    </div>
                    <p className="text-xs text-secondary font-semibold">
                      Next Dispatch: {new Date(sub.nextDispatchDate).toDateString()} ({sub.deliveryTimeSlot})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {sub.items.map((it) => (
                        <span key={it.id} className="px-2 py-0.5 rounded bg-surface-container-low text-xs">
                          {it.quantity}× {it.productName}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {sub.status !== "CANCELLED" && (
                  <div className="px-5 py-3.5 border-t border-outline-variant/25 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSubAction(sub.id, "SKIP_NEXT")}
                      className="px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex items-center gap-1"
                    >
                      <SkipForward className="w-3.5 h-3.5" /> Skip Next
                    </button>
                    {sub.status === "ACTIVE" ? (
                      <button
                        type="button"
                        onClick={() => handleSubAction(sub.id, "PAUSE")}
                        className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSubAction(sub.id, "RESUME")}
                        className="px-3 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5" /> Resume
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSubAction(sub.id, "CANCEL")}
                      className="px-3 py-1.5 rounded-lg text-error hover:bg-error-container/50 text-xs font-bold inline-flex items-center gap-1 ml-auto"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ADDRESSES */}
      {tab === "addresses" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-sm font-bold text-on-surface">Saved Household Delivery Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Address
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={handleAddAddress} className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input required value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (Home/Clinic)" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                <input required value={addrName} onChange={(e) => setAddrName(e.target.value)} placeholder="Recipient Name" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                <input required value={addrPhone} onChange={(e) => setAddrPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input required value={addrDistrict} onChange={(e) => setAddrDistrict(e.target.value)} placeholder="District" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                <input required value={addrCity} onChange={(e) => setAddrCity(e.target.value)} placeholder="City" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                <input required value={addrArea} onChange={(e) => setAddrArea(e.target.value)} placeholder="Area (e.g. Banani)" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                <input required value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder="House / Street" className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
              </div>
              <button type="submit" className="px-5 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold">
                Save Address
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 flex justify-between gap-4">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-primary">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="font-semibold">{addr.recipientName}</p>
                  <p className="text-on-surface-variant">
                    {addr.street}, {addr.area}, {addr.city}, {addr.district}
                  </p>
                  <p className="text-xs text-on-surface-variant">{addr.phone}</p>
                </div>
                <div className="flex flex-col items-end justify-between">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(addr.id)}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="text-error p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: WISHLIST & FOLLOWED FARMS */}
      {tab === "wishlist" && (
        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="font-headline-sm font-bold text-on-surface">Saved Produce ({wishlist.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {wishlist.map((w) => (
                <div key={w.id} className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/30 p-3 space-y-3">
                  <Link href={`/products/${w.slug}`}>
                    <img src={w.imageUrl} alt={w.name} className="w-full h-36 object-cover rounded-xl" />
                  </Link>
                  <div>
                    <p className="text-xs font-bold text-secondary">{w.farmName}</p>
                    <Link href={`/products/${w.slug}`} className="font-label-md font-bold text-on-surface hover:text-primary block truncate">
                      {w.name}
                    </Link>
                    <p className="text-sm font-extrabold text-primary">{formatCurrency(w.price, currency)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => addToCart({ productId: w.id, quantity: 1 })}
                      className="flex-1 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center gap-1"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" /> Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        toggleWishlist(w.id);
                        setWishlist((prev) => prev.filter((x) => x.id !== w.id));
                      }}
                      className="p-2 rounded-lg bg-surface-container text-error"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-headline-sm font-bold text-on-surface">Followed Farms ({followedFarms.length})</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {followedFarms.map((f) => (
                <Link
                  key={f.id}
                  href={`/farms/${f.slug}`}
                  className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30 flex items-center gap-3 hover:border-primary"
                >
                  <img
                    src={f.profileImage || "/images/stitch/img_9fb30ca9f284.jpg"}
                    alt={f.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                  <div>
                    <p className="font-label-md font-bold text-on-surface flex items-center gap-1">
                      <Sprout className="w-3.5 h-3.5 text-secondary" />
                      {f.name}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {f.district} • ★ {f.averageRating.toFixed(1)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PROFILE & ALERTS */}
      {tab === "profile" && (
        <form onSubmit={handleSaveProfile} className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 max-w-2xl space-y-4">
          <h2 className="font-headline-sm font-bold text-on-surface">Household Profile & Cold Alerts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-label-md font-semibold mb-1">Full Name</label>
              <input value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border text-sm" />
            </div>
            <div>
              <label className="block text-label-md font-semibold mb-1">Mobile Number</label>
              <input value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-label-md font-semibold mb-1">Preferred Delivery Hub</label>
            <input value={profZone} onChange={(e) => setProfZone(e.target.value)} className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border text-sm" />
          </div>
          <div>
            <label className="block text-label-md font-semibold mb-1">Dietary Preferences / Allergies</label>
            <input value={profDietary} onChange={(e) => setProfDietary(e.target.value)} placeholder="e.g. Zero pesticide, low sodium..." className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border text-sm" />
          </div>
          <div className="space-y-2 pt-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={whatsappAlerts} onChange={(e) => setWhatsappAlerts(e.target.checked)} />
              Receive harvest readiness WhatsApp updates
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={coldChainAlerts} onChange={(e) => setColdChainAlerts(e.target.checked)} />
              Receive cold-chain truck arrival alerts
            </label>
          </div>
          <button type="submit" disabled={savingProfile} className="px-6 py-2.5 rounded-xl bg-primary text-on-primary font-label-md font-bold inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {savingProfile ? "Saving..." : "Save Profile Changes"}
          </button>
        </form>
      )}
    </div>
  );
}
