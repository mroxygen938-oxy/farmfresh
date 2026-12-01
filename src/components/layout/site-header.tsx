"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  Search,
  Heart,
  ShoppingBasket,
  MapPin,
  ChevronDown,
  Menu,
  X,
  User,
  LogOut,
  LayoutDashboard,
  Sprout,
  ShieldCheck,
  Sun,
  Moon,
} from "lucide-react";
import { useApp } from "@/components/providers/app-providers";
import { formatCurrency, cn } from "@/lib/utils";
import { BrandLogo } from "@/components/layout/brand-logo";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/farms", label: "Farms" },
  { href: "/harvest-calendar", label: "Harvest Calendar" },
  { href: "/recipes", label: "Recipes & Pairings" },
  { href: "/about", label: "About Us" },
  { href: "/faqs", label: "FAQs & Delivery" },
];

const DELIVERY_HUBS = [
  "Dhaka Metro (Gulshan / Banani / Dhanmondi)",
  "Chittagong / Dhaka (Within 25km)",
  "Gazipur / Savar Cold Node",
  "Uttara / Mirpur North Sector",
  "Sylhet / Rajshahi / Khulna Regional",
];

interface SearchResult {
  products: { id: string; name: string; slug: string; price: number; farmName: string; image: string }[];
  farms: { id: string; name: string; slug: string; district: string }[];
  recipes: { id: string; title: string; slug: string }[];
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const {
    currency,
    setCurrency,
    theme,
    toggleTheme,
    deliveryZone,
    setDeliveryZone,
    cartCount,
    cartSubtotal,
    wishlistIds,
  } = useApp();

  const [bannerVisible, setBannerVisible] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchResult | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data);
        }
      } catch {
        // ignore search error
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const q = searchQuery.trim();
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  const role = session?.user?.role;
  const dashboardHref =
    role === "ADMIN" || role === "SUPER_ADMIN" || role === "STAFF"
      ? "/admin"
      : role === "FARMER"
      ? "/farmer"
      : "/customer";

  return (
    <header className="sticky top-0 left-0 w-full z-50 bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      {/* Top Announcement Bar */}
      {bannerVisible && (
        <div className="bg-primary-container text-on-primary py-1.5 px-4 sm:px-margin">
          <div className="max-w-7xl mx-auto flex items-center justify-between font-label-md text-label-md">
            <div className="flex items-center gap-2 min-w-0">
              <span className="bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full font-label-sm text-label-sm uppercase tracking-wider shrink-0 font-bold">
                Fresh Harvest
              </span>
              <span className="truncate text-xs sm:text-label-md">
                Fresh harvest is here — discover what&apos;s growing near you.
              </span>
            </div>
            <button
              aria-label="Dismiss Announcement"
              onClick={() => setBannerVisible(false)}
              className="hover:text-on-primary-container transition-colors flex items-center shrink-0 ml-2"
              type="button"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Header Row */}
      <div className="h-20 max-w-7xl mx-auto px-4 sm:px-margin flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-on-surface hover:bg-surface-container transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link href="/" className="flex items-center shrink-0">
            <BrandLogo />
          </Link>

          {/* Delivery Hub Selector */}
          <div className="relative hidden xl:block">
            <button
              type="button"
              onClick={() => setZoneOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
            >
              <MapPin className="w-4 h-4 text-secondary shrink-0" />
              <span className="font-label-sm text-label-sm font-medium max-w-[230px] truncate">
                Delivering to: <strong className="font-semibold text-primary">{deliveryZone}</strong>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant" />
            </button>

            {zoneOpen && (
              <div className="absolute left-0 mt-2 w-72 rounded-xl bg-surface-container-lowest shadow-xl border border-outline-variant/40 p-2 z-50">
                <div className="px-3 py-1.5 font-label-sm text-on-surface-variant uppercase tracking-wider">
                  Select Cold-Chain Hub
                </div>
                {DELIVERY_HUBS.map((hub) => (
                  <button
                    key={hub}
                    type="button"
                    onClick={() => {
                      setDeliveryZone(hub);
                      setZoneOpen(false);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-lg text-body-sm transition-colors",
                      deliveryZone === hub
                        ? "bg-primary text-on-primary font-semibold"
                        : "hover:bg-surface-container-low text-on-surface"
                    )}
                  >
                    {hub}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Search Bar */}
        <div className="flex-1 max-w-lg hidden lg:block relative">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              className="w-full pl-10 pr-4 py-2 bg-surface-container-low text-on-surface placeholder:text-on-surface-variant rounded-full text-body-sm font-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/40 transition-all"
              placeholder="Search fresh fruits, vegetables, local farms..."
              type="text"
            />
          </form>

          {showSuggestions && suggestions && (suggestions.products.length > 0 || suggestions.farms.length > 0) && (
            <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-surface-container-lowest shadow-2xl border border-outline-variant/30 p-3 z-50 space-y-3">
              {suggestions.products.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant px-2 mb-1">
                    Fresh Produce
                  </div>
                  {suggestions.products.map((p) => (
                    <Link
                      key={p.id}
                      href={`/products/${p.slug}`}
                      className="flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg hover:bg-surface-container-low transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img src={p.image} alt={p.name} className="w-9 h-9 rounded-md object-cover shrink-0" />
                        <div className="min-w-0">
                          <div className="text-body-sm font-semibold text-on-surface truncate">{p.name}</div>
                          <div className="text-[11px] text-on-surface-variant truncate">{p.farmName}</div>
                        </div>
                      </div>
                      <span className="text-label-md font-bold text-primary shrink-0">
                        {formatCurrency(p.price, currency)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
              {suggestions.farms.length > 0 && (
                <div className="border-t border-surface-container pt-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant px-2 mb-1">
                    Verified Farms
                  </div>
                  {suggestions.farms.map((f) => (
                    <Link
                      key={f.id}
                      href={`/farms/${f.slug}`}
                      className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-surface-container-low text-body-sm"
                    >
                      <span className="font-semibold text-primary">{f.name}</span>
                      <span className="text-label-sm text-on-surface-variant">{f.district}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Currency Switch */}
          <button
            type="button"
            onClick={() => setCurrency(currency === "BDT" ? "USD" : "BDT")}
            title="Switch Currency"
            className="hidden md:inline-flex items-center px-2.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-label-sm font-bold text-primary transition-colors"
          >
            {currency === "BDT" ? "৳ BDT" : "$ USD"}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="hidden sm:flex p-2 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Wishlist */}
          <Link
            href="/customer?tab=wishlist"
            aria-label="Wishlist"
            className="relative p-2 text-on-surface-variant hover:text-on-surface rounded-full hover:bg-surface-container transition-colors hidden sm:flex items-center justify-center"
          >
            <Heart className="w-5 h-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-secondary text-on-secondary rounded-full flex items-center justify-center font-label-sm text-[10px] font-bold">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          {/* Multi-Vendor Cart */}
          <Link
            href="/cart"
            aria-label="Harvest Basket"
            className="relative flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
          >
            <div className="relative flex items-center justify-center">
              <ShoppingBasket className="w-5 h-5 text-on-surface" />
              <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 bg-primary text-on-primary rounded-full flex items-center justify-center font-label-sm text-[10px] font-bold">
                {cartCount}
              </span>
            </div>
            <span className="font-label-md text-label-md hidden md:inline text-primary font-bold tabular-nums">
              {formatCurrency(cartSubtotal, currency)}
            </span>
          </Link>

          {/* Become a Seller / Portal */}
          <Link
            href={role === "FARMER" ? "/farmer" : "/farmer/register"}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-secondary text-on-secondary hover:bg-primary transition-colors font-label-md text-label-md font-semibold shadow-sm whitespace-nowrap"
          >
            {role === "FARMER" ? "Farmer Portal" : "Become a Seller"}
          </Link>

          {/* Auth / Profile Menu */}
          <div className="relative pl-1 border-l border-outline-variant/50">
            {session?.user ? (
              <div>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-1.5 p-1 rounded-full hover:bg-surface-container transition-colors"
                >
                  <img
                    alt={session.user.name || "Profile"}
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-secondary-container"
                    src={session.user.image || "/images/stitch/img_811727740b01.jpg"}
                  />
                  <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant hidden md:inline" />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-surface-container-lowest shadow-2xl border border-outline-variant/30 p-2 z-50">
                    <div className="px-3 py-2 border-b border-surface-container mb-1">
                      <div className="font-label-md font-bold text-on-surface truncate">{session.user.name}</div>
                      <div className="text-label-sm text-on-surface-variant truncate">{session.user.email}</div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold uppercase">
                        {session.user.role}
                      </span>
                    </div>
                    <Link
                      href={dashboardHref}
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-container-low text-body-sm text-on-surface"
                    >
                      <LayoutDashboard className="w-4 h-4 text-primary" />
                      <span>My Dashboard</span>
                    </Link>
                    {role === "CUSTOMER" && (
                      <Link
                        href="/customer?tab=orders"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-container-low text-body-sm text-on-surface"
                      >
                        <User className="w-4 h-4 text-primary" />
                        <span>Orders & Tracking</span>
                      </Link>
                    )}
                    {(role === "ADMIN" || role === "SUPER_ADMIN" || role === "STAFF") && (
                      <Link
                        href="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-container-low text-body-sm text-on-surface"
                      >
                        <ShieldCheck className="w-4 h-4 text-primary" />
                        <span>Admin Operations HQ</span>
                      </Link>
                    )}
                    {role === "FARMER" && (
                      <Link
                        href="/farmer"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-container-low text-body-sm text-on-surface"
                      >
                        <Sprout className="w-4 h-4 text-secondary" />
                        <span>Grower Portal</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        signOut({ callbackUrl: "/" });
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-error-container text-error text-body-sm mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary font-label-md font-semibold transition-colors"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Sub-Nav */}
      <div className="border-t border-surface-container hidden lg:block">
        <div className="max-w-7xl mx-auto px-margin">
          <nav className="flex items-center gap-space-lg overflow-x-auto py-2.5">
            {NAV_LINKS.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "font-label-md text-label-md whitespace-nowrap transition-colors py-1",
                    active
                      ? "text-primary font-bold border-b-2 border-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-surface-container bg-surface-container-lowest px-4 py-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search fresh produce, farms..."
              className="w-full pl-9 pr-4 py-2 bg-surface-container-low rounded-full text-body-sm outline-none"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "px-3 py-2 rounded-lg text-label-md font-semibold",
                  pathname === link.href ? "bg-primary text-on-primary" : "bg-surface-container-low text-on-surface"
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-surface-container">
            <Link
              href={role === "FARMER" ? "/farmer" : "/farmer/register"}
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center py-2.5 rounded-lg bg-secondary text-on-secondary font-label-md font-semibold"
            >
              {role === "FARMER" ? "Farmer Portal" : "Become a Seller"}
            </Link>
            <button
              type="button"
              onClick={() => setCurrency(currency === "BDT" ? "USD" : "BDT")}
              className="px-3 py-2.5 rounded-lg bg-surface-container text-primary font-label-md font-bold"
            >
              {currency}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
