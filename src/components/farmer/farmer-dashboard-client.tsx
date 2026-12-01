"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  Wallet,
  Store,
  Plus,
  Edit3,
  Trash2,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  LogOut,
  Loader2,
  Sprout,
  Menu,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { toast } from "sonner";
import { cn, formatCurrency } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";
import { BrandLogo } from "@/components/layout/brand-logo";

interface FarmerProductView {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  shortDescription: string | null;
  description: string;
  price: number;
  compareAtPrice: number | null;
  unit: string;
  unitWeightLabel: string;
  status: string;
  isOrganic: boolean;
  isSeasonal: boolean;
  harvestWindow: string;
  brixIndex: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  imageUrl: string;
  totalSold: number;
}

interface FarmerOrderView {
  id: string;
  subOrderNumber: string;
  orderNumber: string;
  fulfillmentStatus: string;
  subtotalAmount: number;
  farmerNetAmount: number;
  commissionAmount: number;
  customerName: string;
  deliveryArea: string;
  deliverySlotLabel: string | null;
  deliveryWindow: string | null;
  customerNote: string | null;
  placedAt: string;
  items: { id: string; productName: string; quantity: number; unitLabel: string; lineTotal: number }[];
  trackingCode: string | null;
}

interface PayoutView {
  id: string;
  payoutNumber: string;
  amount: number;
  method: string;
  status: string;
  externalReference: string | null;
  requestedAt: string;
  paidAt: string | null;
}

interface CommissionView {
  id: string;
  subOrderNumber: string;
  grossAmount: number;
  commissionAmount: number;
  netFarmerAmount: number;
  status: string;
  createdAt: string;
}

interface MovementView {
  id: string;
  productName: string;
  type: string;
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  reason: string | null;
  createdAt: string;
}

interface FarmerDashboardProps {
  farmer: {
    id: string;
    status: string;
    allowUnapprovedSell: boolean;
    availableBalance: number;
    pendingBalance: number;
    totalPaidOut: number;
    payoutMethod: string;
    payoutAccountName: string | null;
    payoutAccountNumber: string | null;
    rejectionReason: string | null;
  };
  farm: {
    id: string;
    name: string;
    slug: string;
    tagline: string | null;
    description: string;
    story: string | null;
    address: string;
    district: string;
    city: string;
    hubName: string;
    bannerImage: string | null;
    profileImage: string | null;
    baseDeliveryFee: number;
    freeDeliveryMinOrder: number;
    isVerified: boolean;
    averageRating: number;
  } | null;
  documents: { id: string; type: string; title: string; verificationStatus: string }[];
  categories: { id: string; name: string }[];
  products: FarmerProductView[];
  orders: FarmerOrderView[];
  payouts: PayoutView[];
  commissions: CommissionView[];
  movements: MovementView[];
  userName: string;
}

type FarmerTab = "overview" | "products" | "inventory" | "orders" | "payouts" | "profile";

const NEXT_ORDER_ACTIONS: Record<string, { next: string; label: string }[]> = {
  ORDER_PLACED: [
    { next: "ORDER_CONFIRMED", label: "Confirm Harvest" },
    { next: "CANCELLED", label: "Reject" },
  ],
  ORDER_CONFIRMED: [
    { next: "PREPARING", label: "Start Picking" },
  ],
  PREPARING: [
    { next: "PACKED", label: "Mark Packed" },
  ],
  PACKED: [
    { next: "READY_FOR_DELIVERY", label: "Ready for Cold Van" },
  ],
  READY_FOR_DELIVERY: [
    { next: "SHIPPED", label: "Handed to Courier" },
  ],
};

export function FarmerDashboardClient({
  farmer: initialFarmer,
  farm: initialFarm,
  documents,
  categories,
  products: initialProducts,
  orders: initialOrders,
  payouts: initialPayouts,
  commissions,
  movements: initialMovements,
  userName,
}: FarmerDashboardProps) {
  const router = useRouter();
  const { currency } = useApp();

  const [tab, setTab] = useState<FarmerTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [farmer, setFarmer] = useState(initialFarmer);
  const [farm, setFarm] = useState(initialFarm);
  const [products, setProducts] = useState(initialProducts);
  const [orders, setOrders] = useState(initialOrders);
  const [payouts, setPayouts] = useState(initialPayouts);
  const [movements, setMovements] = useState(initialMovements);

  // Product modal state
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [pName, setPName] = useState("");
  const [pCatId, setPCatId] = useState(categories[0]?.id || "");
  const [pDesc, setPDesc] = useState("");
  const [pShort, setPShort] = useState("");
  const [pPrice, setPPrice] = useState("150");
  const [pCompare, setPCompare] = useState("");
  const [pUnit, setPUnit] = useState("kg");
  const [pWeightLabel, setPWeightLabel] = useState("1 kg pack");
  const [pStock, setPStock] = useState("40");
  const [pHarvest, setPHarvest] = useState("HARVESTED_TODAY");
  const [pOrganic, setPOrganic] = useState(true);
  const [pSeasonal, setPSeasonal] = useState(false);
  const [pImageUrl, setPImageUrl] = useState("/images/stitch/img_e95e6bc759c5.jpg");
  const [savingProduct, setSavingProduct] = useState(false);

  // Inventory adjustment state
  const [adjProdId, setAdjProdId] = useState(initialProducts[0]?.id || "");
  const [adjType, setAdjType] = useState<"RESTOCK" | "MANUAL_ADJUSTMENT" | "SPOILAGE_WRITE_OFF">("RESTOCK");
  const [adjDelta, setAdjDelta] = useState("20");
  const [adjReason, setAdjReason] = useState("Morning dawn harvest restock");
  const [adjustingInv, setAdjustingInv] = useState(false);

  // Payout form state
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState(initialFarmer.payoutMethod || "BKASH");
  const [payAccName, setPayAccName] = useState(initialFarmer.payoutAccountName || userName);
  const [payAccNum, setPayAccNum] = useState(initialFarmer.payoutAccountNumber || "");
  const [payNote, setPayNote] = useState("");
  const [requestingPayout, setRequestingPayout] = useState(false);

  // Farm profile form state
  const [fName, setFName] = useState(initialFarm?.name || "");
  const [fTagline, setFTagline] = useState(initialFarm?.tagline || "");
  const [fDesc, setFDesc] = useState(initialFarm?.description || "");
  const [fStory, setFStory] = useState(initialFarm?.story || "");
  const [fFee, setFFee] = useState(String(initialFarm?.baseDeliveryFee ?? 60));
  const [fFreeMin, setFFreeMin] = useState(String(initialFarm?.freeDeliveryMinOrder ?? 1000));
  const [savingFarm, setSavingFarm] = useState(false);

  const canSell = farmer.status === "APPROVED" || farmer.allowUnapprovedSell;
  const lowStockCount = products.filter((p) => p.stockQuantity <= p.lowStockThreshold).length;

  const salesChartData = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const o of orders) {
      if (o.fulfillmentStatus === "CANCELLED") continue;
      const day = new Date(o.placedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      byDay.set(day, (byDay.get(day) ?? 0) + o.farmerNetAmount);
    }
    const entries = Array.from(byDay.entries()).map(([day, net]) => ({ day, net }));
    return entries.length > 0 ? entries : [{ day: "Today", net: 0 }];
  }, [orders]);

  const openNewProductModal = () => {
    setEditingProdId(null);
    setPName("");
    setPCatId(categories[0]?.id || "");
    setPShort("");
    setPDesc("");
    setPPrice("140");
    setPCompare("");
    setPUnit("kg");
    setPWeightLabel("1 kg pack");
    setPStock("50");
    setPHarvest("HARVESTED_TODAY");
    setPOrganic(true);
    setPSeasonal(false);
    setPImageUrl("/images/stitch/img_e95e6bc759c5.jpg");
    setShowProductModal(true);
  };

  const openEditProductModal = (prod: FarmerProductView) => {
    setEditingProdId(prod.id);
    setPName(prod.name);
    setPCatId(prod.categoryId);
    setPShort(prod.shortDescription || "");
    setPDesc(prod.description);
    setPPrice(String(prod.price));
    setPCompare(prod.compareAtPrice ? String(prod.compareAtPrice) : "");
    setPUnit(prod.unit);
    setPWeightLabel(prod.unitWeightLabel);
    setPStock(String(prod.stockQuantity));
    setPHarvest(prod.harvestWindow);
    setPOrganic(prod.isOrganic);
    setPSeasonal(prod.isSeasonal);
    setPImageUrl(prod.imageUrl);
    setShowProductModal(true);
  };

  const handleImageUpload = async (file: File, folder: "products" | "farms", cb: (url: string) => void) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", folder);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      cb(data.url);
      toast.success("Image uploaded");
    } else {
      toast.error(data.error || "Upload failed");
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        ...(editingProdId ? { id: editingProdId } : {}),
        name: pName,
        categoryId: pCatId,
        shortDescription: pShort || undefined,
        description: pDesc,
        price: Number(pPrice),
        compareAtPrice: pCompare ? Number(pCompare) : null,
        unit: pUnit,
        unitWeightLabel: pWeightLabel,
        stockQuantity: Number(pStock),
        harvestWindow: pHarvest,
        isOrganic: pOrganic,
        isSeasonal: pSeasonal,
        imageUrl: pImageUrl,
        status: "ACTIVE",
      };
      const res = await fetch("/api/farmer/products", {
        method: editingProdId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save product");
      } else {
        toast.success(editingProdId ? "Product updated" : "Product listed!");
        setShowProductModal(false);
        router.refresh();
        // Also refresh client state optimistically
        const refreshed = await fetch("/api/farmer/products");
        if (refreshed.ok) {
          const rData = await refreshed.json();
          setProducts(
            (rData.products || []).map((p: Record<string, unknown>) => {
              const inv = p.inventory as { stockQuantity?: number; lowStockThreshold?: number } | null;
              const cat = p.category as { name?: string } | null;
              const imgs = (p.images as { url: string }[]) || [];
              return {
                id: p.id as string,
                name: p.name as string,
                slug: p.slug as string,
                categoryId: p.categoryId as string,
                categoryName: cat?.name || "Produce",
                shortDescription: (p.shortDescription as string) || null,
                description: p.description as string,
                price: Number(p.price),
                compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
                unit: p.unit as string,
                unitWeightLabel: p.unitWeightLabel as string,
                status: p.status as string,
                isOrganic: Boolean(p.isOrganic),
                isSeasonal: Boolean(p.isSeasonal),
                harvestWindow: p.harvestWindow as string,
                brixIndex: p.brixIndex ? Number(p.brixIndex) : null,
                stockQuantity: inv?.stockQuantity ?? 0,
                lowStockThreshold: inv?.lowStockThreshold ?? 10,
                imageUrl: imgs[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
                totalSold: Number(p.totalSold ?? 0),
              };
            })
          );
        }
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductStatus = async (productId: string) => {
    const res = await fetch("/api/farmer/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleStatusId: productId }),
    });
    const data = await res.json();
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, status: data.product.status } : p))
      );
      toast.success("Product visibility updated");
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const res = await fetch(`/api/farmer/products?id=${productId}`, { method: "DELETE" });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      toast.success("Product removed from catalog");
    }
  };

  const handleInventoryAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustingInv(true);
    try {
      const rawDelta = Number(adjDelta);
      const signedDelta =
        adjType === "SPOILAGE_WRITE_OFF" ? -Math.abs(rawDelta) : rawDelta;
      const res = await fetch("/api/farmer/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: adjProdId,
          type: adjType,
          quantityDelta: signedDelta,
          reason: adjReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Inventory update failed");
      } else {
        const prodName = products.find((p) => p.id === adjProdId)?.name || "Produce";
        const prevQty = products.find((p) => p.id === adjProdId)?.stockQuantity ?? 0;
        setProducts((prev) =>
          prev.map((p) =>
            p.id === adjProdId ? { ...p, stockQuantity: data.inventory.stockQuantity } : p
          )
        );
        setMovements((prev) => [
          {
            id: `mv_${Date.now()}`,
            productName: prodName,
            type: adjType,
            quantityDelta: signedDelta,
            previousQty: prevQty,
            newQty: data.inventory.stockQuantity,
            reason: adjReason,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        toast.success("Stock adjusted cleanly");
      }
    } finally {
      setAdjustingInv(false);
    }
  };

  const handleOrderTransition = async (sellerOrderId: string, nextStatus: string) => {
    const res = await fetch("/api/farmer/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sellerOrderId, status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not update order");
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === sellerOrderId ? { ...o, fulfillmentStatus: nextStatus } : o
        )
      );
      toast.success(`Suborder moved to ${nextStatus.replace(/_/g, " ")}`);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingPayout(true);
    try {
      const amount = Number(payAmount);
      const res = await fetch("/api/farmer/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          method: payMethod,
          accountName: payAccName,
          accountNumber: payAccNum,
          farmerNotes: payNote || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Payout request rejected");
      } else {
        setFarmer((prev) => ({
          ...prev,
          availableBalance: prev.availableBalance - amount,
        }));
        setPayouts((prev) => [
          {
            id: data.payout.id,
            payoutNumber: data.payout.payoutNumber,
            amount,
            method: payMethod,
            status: "REQUESTED",
            externalReference: null,
            requestedAt: new Date().toISOString(),
            paidAt: null,
          },
          ...prev,
        ]);
        setPayAmount("");
        toast.success("Payout request submitted to finance desk!");
      }
    } finally {
      setRequestingPayout(false);
    }
  };

  const handleSaveFarmProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFarm(true);
    try {
      const res = await fetch("/api/farmer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fName,
          tagline: fTagline,
          description: fDesc,
          story: fStory,
          baseDeliveryFee: Number(fFee),
          freeDeliveryMinOrder: Number(fFreeMin),
          payoutMethod: payMethod,
          payoutAccountName: payAccName,
          payoutAccountNumber: payAccNum,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFarm((prev) => (prev ? { ...prev, name: data.farm.name, tagline: data.farm.tagline } : prev));
        toast.success("Storefront & payout settings saved");
      } else {
        toast.error(data.error || "Failed to update farm settings");
      }
    } finally {
      setSavingFarm(false);
    }
  };

  const NAV_ITEMS: { key: FarmerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "overview", label: "Grower Overview", icon: LayoutDashboard },
    { key: "products", label: `Produce Catalog (${products.length})`, icon: Package },
    { key: "inventory", label: `Stock & Batches (${lowStockCount} low)`, icon: Boxes },
    { key: "orders", label: `Dispatch Manifests (${orders.length})`, icon: Truck },
    { key: "payouts", label: "Earnings & Payouts", icon: Wallet },
    { key: "profile", label: "Storefront Settings", icon: Store },
  ];

  return (
    <div className="min-h-screen flex bg-surface-container-low text-on-surface">
      {/* Left Sidebar (Stitch Grower Portal) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 bg-surface-container-lowest border-r border-outline-variant/30 flex flex-col justify-between transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/">
              <BrandLogo subtitle="Grower Portal" size="sm" />
            </Link>
            <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          {farm && (
            <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-1.5">
              <div className="flex items-center gap-2.5">
                <img
                  src={farm.profileImage || "/images/stitch/img_9fb30ca9f284.jpg"}
                  alt={farm.name}
                  className="w-10 h-10 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <p className="font-label-md font-bold truncate">{farm.name}</p>
                  <p className="text-[11px] text-on-surface-variant">{farm.district}</p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-block px-2 py-0.5 rounded-full text-[10px] font-bold",
                  farmer.status === "APPROVED"
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-amber-100 text-amber-900"
                )}
              >
                Status: {farmer.status}
              </span>
            </div>
          )}

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-label-md font-semibold transition-all text-left",
                  tab === item.key
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                )}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-outline-variant/25 space-y-2">
          {farm?.isVerified && (
            <Link
              href={`/farms/${farm.slug}`}
              className="w-full py-2 px-3 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              Public Storefront <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="w-full py-2 px-3 rounded-lg text-error hover:bg-error-container/40 text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-surface-container-lowest border-b border-outline-variant/30 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg border">
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-headline-sm font-bold text-on-surface">
              {NAV_ITEMS.find((i) => i.key === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs font-bold text-primary hover:underline">
              ← Marketplace
            </Link>
            {canSell && (
              <button
                type="button"
                onClick={openNewProductModal}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add Produce
              </button>
            )}
          </div>
        </header>

        <main className="p-4 sm:p-8 space-y-6 max-w-6xl w-full mx-auto">
          {/* Application Gate Banner */}
          {!canSell && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-headline-sm font-bold text-amber-900 dark:text-amber-200">
                    Farm Application Status: {farmer.status}
                  </h2>
                  <p className="text-body-sm text-amber-800 dark:text-amber-300 mt-1">
                    {farmer.rejectionReason
                      ? `Reviewer note: ${farmer.rejectionReason}`
                      : "Your farm profile and verification documents are pending administrator approval before products can be published for customer checkout."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {documents.map((d) => (
                  <span key={d.id} className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-black/30 text-xs font-semibold">
                    {d.type}: {d.verificationStatus}
                  </span>
                ))}
                <Link href="/farmer/register" className="text-xs font-bold text-primary underline ml-auto">
                  Update Verification Documents →
                </Link>
              </div>
            </div>
          )}

          {/* TAB: OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30">
                  <p className="text-xs text-on-surface-variant font-semibold">Available For Payout</p>
                  <p className="font-headline-md text-2xl font-extrabold text-primary tabular-nums mt-1">
                    {formatCurrency(farmer.availableBalance, currency)}
                  </p>
                  <p className="text-[11px] text-secondary mt-1">Ready to withdraw</p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30">
                  <p className="text-xs text-on-surface-variant font-semibold">Pending Escrow (In Transit)</p>
                  <p className="font-headline-md text-2xl font-extrabold text-on-surface tabular-nums mt-1">
                    {formatCurrency(farmer.pendingBalance, currency)}
                  </p>
                  <p className="text-[11px] text-on-surface-variant mt-1">Unlocks on delivery</p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30">
                  <p className="text-xs text-on-surface-variant font-semibold">Total Paid Out</p>
                  <p className="font-headline-md text-2xl font-extrabold text-secondary tabular-nums mt-1">
                    {formatCurrency(farmer.totalPaidOut, currency)}
                  </p>
                  <p className="text-[11px] text-on-surface-variant mt-1">85% grower share</p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30">
                  <p className="text-xs text-on-surface-variant font-semibold">Total Sub-Orders</p>
                  <p className="font-headline-md text-2xl font-extrabold text-primary mt-1">
                    {orders.length}
                  </p>
                  <p className="text-[11px] text-on-surface-variant mt-1">★ {farm?.averageRating.toFixed(1) || "5.0"} farm rating</p>
                </div>
              </div>

              {/* Revenue Analytics Recharts */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
                <h2 className="font-headline-sm font-bold text-on-surface">
                  Direct Grower Revenue Timeline (Net After 15% Logistics Split)
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={salesChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="day" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="net"
                        stroke="#166534"
                        fill="#DCFCE7"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Cold-Chain Pickup Manifest */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline-sm font-bold text-on-surface">
                    Active Cold-Chain Pickup Manifest
                  </h2>
                  <button onClick={() => setTab("orders")} className="text-xs font-bold text-primary hover:underline">
                    View All Orders →
                  </button>
                </div>
                {orders.slice(0, 5).map((ord) => {
                  const actions = NEXT_ORDER_ACTIONS[ord.fulfillmentStatus] || [];
                  return (
                    <div
                      key={ord.id}
                      className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary">{ord.subOrderNumber}</span>
                          <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                            {ord.fulfillmentStatus.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          Customer: {ord.customerName} ({ord.deliveryArea}) • {ord.deliverySlotLabel} • Net:{" "}
                          <strong>{formatCurrency(ord.farmerNetAmount, currency)}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {actions.map((act) => (
                          <button
                            key={act.next}
                            type="button"
                            onClick={() => handleOrderTransition(ord.id, act.next)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-xs font-bold",
                              act.next === "CANCELLED"
                                ? "bg-error-container text-error"
                                : "bg-primary text-on-primary"
                            )}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: PRODUCTS */}
          {tab === "products" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm font-bold">Listed Farm Produce</h2>
                <button
                  type="button"
                  disabled={!canSell}
                  onClick={openNewProductModal}
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Create Product
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {products.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/30 flex flex-col justify-between"
                  >
                    <div>
                      <div className="h-40 relative bg-surface-container">
                        <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                        <span
                          className={cn(
                            "absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold",
                            prod.status === "ACTIVE"
                              ? "bg-secondary-container text-on-secondary-container"
                              : "bg-surface-container-lowest text-on-surface-variant"
                          )}
                        >
                          {prod.status}
                        </span>
                      </div>
                      <div className="p-4 space-y-1">
                        <p className="text-xs font-bold text-secondary">{prod.categoryName}</p>
                        <h3 className="font-headline-sm font-bold text-on-surface">{prod.name}</h3>
                        <p className="text-sm font-extrabold text-primary">
                          {formatCurrency(prod.price, currency)} / {prod.unitWeightLabel}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Stock: <strong>{prod.stockQuantity}</strong> • Sold: {prod.totalSold}
                        </p>
                      </div>
                    </div>
                    <div className="p-3.5 border-t border-outline-variant/25 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEditProductModal(prod)}
                        className="px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleProductStatus(prod.id)}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-low text-xs font-bold border border-outline-variant/30"
                      >
                        {prod.status === "ACTIVE" ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod.id)}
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

          {/* TAB: INVENTORY */}
          {tab === "inventory" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleInventoryAdjust}
                className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4 h-fit"
              >
                <h2 className="font-headline-sm font-bold text-on-surface">Log Harvest Stock Movement</h2>
                <div>
                  <label className="block text-xs font-bold mb-1">Produce Item</label>
                  <select
                    value={adjProdId}
                    onChange={(e) => setAdjProdId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Current: {p.stockQuantity})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Movement Type</label>
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value as typeof adjType)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  >
                    <option value="RESTOCK">Dawn Harvest Restock (+)</option>
                    <option value="MANUAL_ADJUSTMENT">Manual Stock Adjustment (+/-)</option>
                    <option value="SPOILAGE_WRITE_OFF">Spoilage Write-Off (-)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Quantity Change</label>
                  <input
                    type="number"
                    required
                    value={adjDelta}
                    onChange={(e) => setAdjDelta(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Reason / Batch Note</label>
                  <input
                    type="text"
                    required
                    value={adjReason}
                    onChange={(e) => setAdjReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adjustingInv || !adjProdId}
                  className="w-full py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold"
                >
                  {adjustingInv ? "Recording..." : "Update Batch Inventory"}
                </button>
              </form>

              <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
                <h2 className="font-headline-sm font-bold text-on-surface">Recent Stock Ledger</h2>
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
                  {movements.map((mv) => (
                    <div
                      key={mv.id}
                      className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between text-xs border border-outline-variant/20"
                    >
                      <div>
                        <p className="font-bold text-on-surface">{mv.productName}</p>
                        <p className="text-on-surface-variant">
                          {mv.type.replace(/_/g, " ")} • {mv.reason || "Adjustment"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={cn("font-extrabold", mv.quantityDelta >= 0 ? "text-secondary" : "text-error")}>
                          {mv.quantityDelta >= 0 ? `+${mv.quantityDelta}` : mv.quantityDelta}
                        </p>
                        <p className="text-on-surface-variant">New Qty: {mv.newQty}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: ORDERS */}
          {tab === "orders" && (
            <div className="space-y-4">
              {orders.map((ord) => {
                const actions = NEXT_ORDER_ACTIONS[ord.fulfillmentStatus] || [];
                return (
                  <div key={ord.id} className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-headline-sm font-bold text-primary">{ord.subOrderNumber}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">
                            {ord.fulfillmentStatus.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          Order #{ord.orderNumber} • {ord.customerName} • {ord.deliveryArea} • Tracking: {ord.trackingCode || "Pending"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-headline-sm font-extrabold text-primary tabular-nums">
                          {formatCurrency(ord.farmerNetAmount, currency)}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          Gross {formatCurrency(ord.subtotalAmount, currency)} (-{formatCurrency(ord.commissionAmount, currency)} fee)
                        </p>
                      </div>
                    </div>
                    {ord.customerNote && (
                      <p className="text-xs bg-surface-container-low px-3 py-2 rounded-lg text-primary">
                        Buyer Note: &ldquo;{ord.customerNote}&rdquo;
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant/20">
                      <div className="flex flex-wrap gap-2">
                        {ord.items.map((it) => (
                          <span key={it.id} className="px-2.5 py-1 rounded-lg bg-surface-container-low text-xs font-medium">
                            {it.quantity}× {it.productName} ({it.unitLabel})
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        {actions.map((act) => (
                          <button
                            key={act.next}
                            type="button"
                            onClick={() => handleOrderTransition(ord.id, act.next)}
                            className={cn(
                              "px-3.5 py-1.5 rounded-lg text-xs font-bold",
                              act.next === "CANCELLED" ? "bg-error-container text-error" : "bg-primary text-on-primary"
                            )}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB: PAYOUTS & COMMISSIONS */}
          {tab === "payouts" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleRequestPayout} className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4 h-fit">
                <h2 className="font-headline-sm font-bold text-on-surface">Request Grower Payout</h2>
                <div className="p-4 rounded-xl bg-secondary-container/35 border border-secondary/20">
                  <p className="text-xs font-semibold text-on-surface-variant">Available Withdrawable Balance</p>
                  <p className="font-headline-md text-2xl font-extrabold text-primary tabular-nums">
                    {formatCurrency(farmer.availableBalance, currency)}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Amount (BDT, min ৳ 500)</label>
                  <input
                    type="number"
                    required
                    min={500}
                    max={Math.max(500, farmer.availableBalance)}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="e.g. 2000"
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Settlement Channel</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  >
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="ROCKET">Rocket</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={payAccName}
                    onChange={(e) => setPayAccName(e.target.value)}
                    placeholder="Account Name"
                    className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  />
                  <input
                    required
                    value={payAccNum}
                    onChange={(e) => setPayAccNum(e.target.value)}
                    placeholder="Account / Wallet #"
                    className="px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                  />
                </div>
                <input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Optional reference note"
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm"
                />
                <button
                  type="submit"
                  disabled={requestingPayout || farmer.availableBalance < 500}
                  className="w-full py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50"
                >
                  {requestingPayout ? "Submitting..." : "Submit Payout Request"}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-6">
                <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-3">
                  <h3 className="font-headline-sm font-bold">Payout Requests</h3>
                  {payouts.length === 0 ? (
                    <p className="text-xs text-on-surface-variant">No payouts requested yet.</p>
                  ) : (
                    payouts.map((py) => (
                      <div key={py.id} className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between text-xs border border-outline-variant/20">
                        <div>
                          <p className="font-bold text-primary">{py.payoutNumber} • {py.method}</p>
                          <p className="text-on-surface-variant">
                            {new Date(py.requestedAt).toLocaleDateString()} {py.externalReference ? `• Ref: ${py.externalReference}` : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-extrabold">{formatCurrency(py.amount, currency)}</p>
                          <span className="px-2 py-0.5 rounded bg-secondary-container text-[10px] font-bold">{py.status}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-3">
                  <h3 className="font-headline-sm font-bold">Commission Settlement Ledger</h3>
                  {commissions.slice(0, 8).map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold">{c.subOrderNumber}</p>
                        <p className="text-on-surface-variant">
                          Gross {formatCurrency(c.grossAmount, currency)} • Platform Fee {formatCurrency(c.commissionAmount, currency)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-secondary">{formatCurrency(c.netFarmerAmount, currency)}</p>
                        <span className="text-[10px] font-bold uppercase">{c.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: FARM PROFILE SETTINGS */}
          {tab === "profile" && (
            <form onSubmit={handleSaveFarmProfile} className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 max-w-3xl space-y-4">
              <h2 className="font-headline-sm font-bold text-on-surface flex items-center gap-2">
                <Sprout className="w-5 h-5 text-primary" /> Storefront & Dispatch Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Farm Name</label>
                  <input required value={fName} onChange={(e) => setFName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Storefront Tagline</label>
                  <input value={fTagline} onChange={(e) => setFTagline(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Farm Description</label>
                <textarea rows={3} value={fDesc} onChange={(e) => setFDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Agronomic Heritage Story</label>
                <textarea rows={3} value={fStory} onChange={(e) => setFStory(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Base Shipping Fee (BDT)</label>
                  <input type="number" value={fFee} onChange={(e) => setFFee(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Free Delivery Order Threshold (BDT)</label>
                  <input type="number" value={fFreeMin} onChange={(e) => setFFreeMin(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
              </div>
              <button type="submit" disabled={savingFarm} className="px-6 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {savingFarm ? "Saving..." : "Save Storefront Settings"}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Product Create / Edit Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl border border-outline-variant/40">
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3">
              <h3 className="font-headline-sm font-bold text-primary">
                {editingProdId ? "Update Produce Listing" : "List New Farm Produce"}
              </h3>
              <button type="button" onClick={() => setShowProductModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Product Title</label>
                  <input required minLength={3} value={pName} onChange={(e) => setPName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Category</label>
                  <select value={pCatId} onChange={(e) => setPCatId(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm">
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Price (BDT)</label>
                  <input type="number" required step="0.01" value={pPrice} onChange={(e) => setPPrice(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Compare Price</label>
                  <input type="number" step="0.01" value={pCompare} onChange={(e) => setPCompare(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Unit</label>
                  <input required value={pUnit} onChange={(e) => setPUnit(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Pack Label</label>
                  <input required value={pWeightLabel} onChange={(e) => setPWeightLabel(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Initial / Batch Stock</label>
                  <input type="number" required min={0} value={pStock} onChange={(e) => setPStock(e.target.value)} disabled={Boolean(editingProdId)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm disabled:opacity-60" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Harvest Window</label>
                  <select value={pHarvest} onChange={(e) => setPHarvest(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm">
                    <option value="HARVESTED_TODAY">Harvested Today</option>
                    <option value="HARVESTED_YESTERDAY">Harvested Yesterday</option>
                    <option value="YEAR_ROUND">Year-Round Pantry</option>
                    <option value="PRE_ORDER">Pre-Order</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Short Summary</label>
                <input value={pShort} onChange={(e) => setPShort(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Full Agronomic Description (min 10 chars)</label>
                <textarea required minLength={10} rows={3} value={pDesc} onChange={(e) => setPDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border text-sm" />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={pOrganic} onChange={(e) => setPOrganic(e.target.checked)} />
                  100% Certified Organic
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={pSeasonal} onChange={(e) => setPSeasonal(e.target.checked)} />
                  Seasonal Peak Crop
                </label>
              </div>

              <div className="flex items-center gap-3">
                <img src={pImageUrl} alt="Product preview" className="w-16 h-16 rounded-xl object-cover border" />
                <label className="px-3.5 py-2 rounded-lg bg-surface-container text-primary text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  Upload Product Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f, "products", setPImageUrl);
                    }}
                  />
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-outline-variant/25">
                <button type="button" onClick={() => setShowProductModal(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={savingProduct} className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5">
                  {savingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingProdId ? "Save Changes" : "Publish Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
