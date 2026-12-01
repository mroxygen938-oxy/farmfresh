import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import crypto from "crypto";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type CurrencyCode = "BDT" | "USD";

const CURRENCY_CONFIG: Record<CurrencyCode, { symbol: string; rateFromBdt: number; locale: string }> = {
  BDT: { symbol: "৳", rateFromBdt: 1, locale: "en-BD" },
  USD: { symbol: "$", rateFromBdt: 1 / 120, locale: "en-US" },
};

export function formatCurrency(
  amount: number | string | { toString(): string },
  currency: CurrencyCode = "BDT"
): string {
  const numeric = typeof amount === "number" ? amount : Number(amount.toString());
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.BDT;
  const converted = safe * cfg.rateFromBdt;

  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: converted % 1 === 0 && currency === "BDT" ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(converted);

  return `${cfg.symbol} ${formatted}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function generateReference(prefix: string): string {
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  const stamp = Date.now().toString().slice(-5);
  return `${prefix}-${stamp}${rand}`;
}

export function computeAuditHash(payload: Record<string, unknown>): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}

export function formatRelativeTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
