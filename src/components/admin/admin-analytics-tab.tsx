"use client";

import React from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  TrendingUp,
  Users,
  ShoppingBag,
  Wallet,
  Download,
  Sprout,
  Star,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { CurrencyCode } from "@/lib/utils";

export interface AdminOverviewData {
  kpis: {
    grossMarketplaceValue: number;
    totalOrders: number;
    platformCommission: number;
    farmerNetPayable: number;
    pendingPayoutAmount: number;
    pendingPayoutCount: number;
    totalCustomers: number;
    approvedFarms: number;
    pendingFarms: number;
    activeProducts: number;
  };
  topProducts: { id: string; name: string; slug: string; price: number; totalSold: number; averageRating: number; farmName: string }[];
  topFarms: { id: string; name: string; slug: string; district: string; averageRating: number; reviewCount: number; orderCount: number; productCount: number }[];
  categoryDistribution: { name: string; count: number }[];
  recentOrders: { id: string; orderNumber: string; customerName: string; grandTotal: number; orderStatus: string; placedAt: string }[];
}

export function AdminAnalyticsTab({
  data,
  currency,
  canExportFinancials,
}: {
  data: AdminOverviewData;
  currency: CurrencyCode;
  canExportFinancials: boolean;
}) {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between text-on-surface-variant text-xs font-semibold">
            <span>Gross Marketplace Value</span>
            <TrendingUp className="w-4 h-4 text-primary" />
          </div>
          <p className="font-headline-md text-2xl font-extrabold text-primary tabular-nums mt-2">
            {formatCurrency(data.kpis.grossMarketplaceValue, currency)}
          </p>
          <p className="text-xs text-secondary font-medium mt-1">
            Platform Split: {formatCurrency(data.kpis.platformCommission, currency)}
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between text-on-surface-variant text-xs font-semibold">
            <span>Total Orders Processed</span>
            <ShoppingBag className="w-4 h-4 text-primary" />
          </div>
          <p className="font-headline-md text-2xl font-extrabold text-on-surface mt-2">
            {data.kpis.totalOrders}
          </p>
          <p className="text-xs text-on-surface-variant mt-1">
            {data.kpis.activeProducts} active seasonal SKUs
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between text-on-surface-variant text-xs font-semibold">
            <span>Pending Payout Clearinghouse</span>
            <Wallet className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-headline-md text-2xl font-extrabold text-on-surface tabular-nums mt-2">
            {formatCurrency(data.kpis.pendingPayoutAmount, currency)}
          </p>
          <p className="text-xs text-amber-700 font-semibold mt-1">
            {data.kpis.pendingPayoutCount} payout requests in queue
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between text-on-surface-variant text-xs font-semibold">
            <span>Network Ecosystem</span>
            <Users className="w-4 h-4 text-secondary" />
          </div>
          <p className="font-headline-md text-2xl font-extrabold text-primary mt-2">
            {data.kpis.approvedFarms} Farms
          </p>
          <p className="text-xs text-on-surface-variant mt-1">
            {data.kpis.totalCustomers} Customers • {data.kpis.pendingFarms} pending KYC
          </p>
        </div>
      </div>

      {/* Exports Bar */}
      {canExportFinancials && (
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-label-md font-bold text-on-surface">Financial & Ledger Exports</p>
            <p className="text-xs text-on-surface-variant">
              Download audited order revenue and farmer payout CSV sheets directly from PostgreSQL.
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href="/api/admin/reports?format=csv&report=orders"
              className="px-4 py-2 rounded-xl bg-surface-container text-primary text-xs font-bold inline-flex items-center gap-1.5 hover:bg-secondary-container"
            >
              <Download className="w-3.5 h-3.5" /> Export Orders CSV
            </a>
            <a
              href="/api/admin/reports?format=csv&report=payouts"
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Payouts CSV
            </a>
          </div>
        </div>
      )}

      {/* Charts + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-4">
          <h3 className="font-headline-sm font-bold text-on-surface">
            Catalog Density Across Botanical Categories
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categoryDistribution}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" fill="#166534" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-3">
          <h3 className="font-headline-sm font-bold text-on-surface">Recent Marketplace Activity</h3>
          <div className="space-y-2.5">
            {data.recentOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between text-xs border border-outline-variant/20"
              >
                <div>
                  <Link href={`/orders/${ord.orderNumber}`} className="font-bold text-primary hover:underline">
                    #{ord.orderNumber}
                  </Link>
                  <p className="text-on-surface-variant">{ord.customerName}</p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold">{formatCurrency(ord.grandTotal, currency)}</p>
                  <span className="text-[10px] font-bold text-secondary">
                    {ord.orderStatus.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Selling Products & Top Farms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-3">
          <h3 className="font-headline-sm font-bold text-on-surface">Top Selling Produce</h3>
          <div className="divide-y divide-outline-variant/20 text-xs">
            {data.topProducts.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <Link href={`/products/${p.slug}`} className="font-bold text-on-surface hover:text-primary">
                    {p.name}
                  </Link>
                  <p className="text-on-surface-variant">{p.farmName}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">{p.totalSold} sold</p>
                  <p className="text-on-surface-variant">{formatCurrency(p.price, currency)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 space-y-3">
          <h3 className="font-headline-sm font-bold text-on-surface flex items-center gap-1.5">
            <Sprout className="w-4 h-4 text-secondary" /> Highest Rated Partner Farms
          </h3>
          <div className="divide-y divide-outline-variant/20 text-xs">
            {data.topFarms.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <Link href={`/farms/${f.slug}`} className="font-bold text-on-surface hover:text-primary">
                    {f.name}
                  </Link>
                  <p className="text-on-surface-variant">
                    {f.district} • {f.productCount} SKUs
                  </p>
                </div>
                <div className="text-right flex items-center gap-1 font-bold text-primary">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {f.averageRating.toFixed(1)} ({f.reviewCount})
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
