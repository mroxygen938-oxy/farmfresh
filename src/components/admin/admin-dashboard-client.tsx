"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Sprout,
  Users,
  Package,
  Truck,
  Wallet,
  FileEdit,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { BrandLogo } from "@/components/layout/brand-logo";
import { AdminAnalyticsTab, AdminOverviewData } from "@/components/admin/admin-analytics-tab";
import { AdminFarmersTab, AdminFarmerRow } from "@/components/admin/admin-farmers-tab";
import {
  AdminCustomersPanel,
  AdminCatalogPanel,
  AdminOrdersLogisticsPanel,
  AdminFinancePromoPanel,
  AdminCustomerRow,
  AdminProductRow,
  AdminCategoryRow,
  AdminOrderRow,
  AdminDeliveryRow,
  AdminPayoutRow,
  AdminCouponRow,
  AdminReviewRow,
} from "@/components/admin/admin-commerce-tab";
import {
  AdminCmsPanel,
  AdminSettingsAndRbacPanel,
  AdminCmsData,
  AdminStaffData,
  AdminSettingsData,
} from "@/components/admin/admin-cms-settings-tab";

interface AdminDashboardClientProps {
  operator: { name: string; email: string; role: string; staffRoleName?: string | null };
  grantedPermissions: string[];
  overview: AdminOverviewData;
  farmers: AdminFarmerRow[];
  customers: AdminCustomerRow[];
  products: AdminProductRow[];
  categories: AdminCategoryRow[];
  orders: AdminOrderRow[];
  deliveries: AdminDeliveryRow[];
  payouts: AdminPayoutRow[];
  coupons: AdminCouponRow[];
  reviews: AdminReviewRow[];
  cms: AdminCmsData;
  staff: AdminStaffData;
  settings: AdminSettingsData;
}

type AdminTab = "overview" | "farmers" | "customers" | "catalog" | "orders" | "finance" | "cms" | "settings";

export function AdminDashboardClient(props: AdminDashboardClientProps) {
  const { currency } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const hasPerm = (key: string) =>
    props.operator.role === "SUPER_ADMIN" ||
    props.operator.role === "ADMIN" ||
    props.grantedPermissions.includes(key);

  const navItems = useMemo(() => {
    const items: { key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; allowed: boolean }[] = [
      { key: "overview", label: "Operations & Analytics", icon: LayoutDashboard, allowed: hasPerm(PERMISSIONS.VIEW_ANALYTICS) },
      { key: "farmers", label: `Farmers & KYC (${props.overview.kpis.pendingFarms} pending)`, icon: Sprout, allowed: hasPerm(PERMISSIONS.MANAGE_FARMERS) },
      { key: "customers", label: `Customers (${props.customers.length})`, icon: Users, allowed: hasPerm(PERMISSIONS.MANAGE_CUSTOMERS) },
      { key: "catalog", label: "Products & Categories", icon: Package, allowed: hasPerm(PERMISSIONS.MANAGE_PRODUCTS) || hasPerm(PERMISSIONS.MANAGE_CATEGORIES) },
      { key: "orders", label: "Orders & Cold Fleet", icon: Truck, allowed: hasPerm(PERMISSIONS.MANAGE_ORDERS) || hasPerm(PERMISSIONS.MANAGE_DELIVERIES) },
      { key: "finance", label: "Payouts, Coupons & QA", icon: Wallet, allowed: hasPerm(PERMISSIONS.APPROVE_PAYOUTS) || hasPerm(PERMISSIONS.MANAGE_COUPONS) || hasPerm(PERMISSIONS.MODERATE_REVIEWS) },
      { key: "cms", label: "CMS & Harvest Calendar", icon: FileEdit, allowed: hasPerm(PERMISSIONS.MANAGE_CMS) },
      { key: "settings", label: "Settings, RBAC & Audit", icon: Settings, allowed: hasPerm(PERMISSIONS.MANAGE_SETTINGS) || hasPerm(PERMISSIONS.MANAGE_STAFF) },
    ];
    return items.filter((i) => i.allowed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.grantedPermissions, props.operator.role]);

  const [tab, setTab] = useState<AdminTab>(navItems[0]?.key || "overview");

  return (
    <div className="min-h-screen flex bg-surface-container-low text-on-surface">
      {/* Operations HQ Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 bg-surface-container-lowest border-r border-outline-variant/30 flex flex-col justify-between transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/">
              <BrandLogo subtitle="Operations HQ" size="sm" />
            </Link>
            <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-3 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-xs space-y-1">
            <p className="font-bold text-on-surface truncate">{props.operator.name}</p>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
              <ShieldCheck className="w-3 h-3" />
              {props.operator.staffRoleName || props.operator.role}
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left",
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
          <Link href="/" className="w-full py-2 px-3 rounded-lg bg-surface-container text-primary text-xs font-bold inline-flex justify-center">
            View Public Storefront
          </Link>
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
              {navItems.find((i) => i.key === tab)?.label || "Operations Platform"}
            </h1>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-bold">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              Cold Hubs Active • PostgreSQL Verified
            </span>
          </div>
        </header>

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {tab === "overview" && (
            <AdminAnalyticsTab
              data={props.overview}
              currency={currency}
              canExportFinancials={hasPerm(PERMISSIONS.VIEW_FINANCIAL_REPORTS)}
            />
          )}
          {tab === "farmers" && (
            <AdminFarmersTab
              farmers={props.farmers}
              canApprove={hasPerm(PERMISSIONS.APPROVE_FARMERS)}
            />
          )}
          {tab === "customers" && (
            <AdminCustomersPanel initialCustomers={props.customers} currency={currency} />
          )}
          {tab === "catalog" && (
            <AdminCatalogPanel
              initialProducts={props.products}
              initialCategories={props.categories}
              currency={currency}
            />
          )}
          {tab === "orders" && (
            <AdminOrdersLogisticsPanel
              initialOrders={props.orders}
              initialDeliveries={props.deliveries}
              currency={currency}
            />
          )}
          {tab === "finance" && (
            <AdminFinancePromoPanel
              initialPayouts={props.payouts}
              initialCoupons={props.coupons}
              initialReviews={props.reviews}
              currency={currency}
            />
          )}
          {tab === "cms" && <AdminCmsPanel initialCms={props.cms} />}
          {tab === "settings" && (
            <AdminSettingsAndRbacPanel initialSettings={props.settings} initialStaff={props.staff} />
          )}
        </main>
      </div>
    </div>
  );
}
