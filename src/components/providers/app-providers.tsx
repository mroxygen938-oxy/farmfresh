"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { Toaster, toast } from "sonner";
import type { CurrencyCode } from "@/lib/utils";

export interface CartItemView {
  id: string;
  productId: string;
  variantId?: string | null;
  productName: string;
  productSlug: string;
  imageUrl: string;
  unitLabel: string;
  unitPrice: number;
  quantity: number;
  stockAvailable: number;
  savedForLater: boolean;
  farmNote?: string | null;
  harvestTimeLabel?: string | null;
  farm: {
    id: string;
    name: string;
    slug: string;
    district: string;
    distanceKm: number;
    baseDeliveryFee: number;
    freeDeliveryMinOrder: number;
    farmerName: string;
  };
}

interface AppContextValue {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  deliveryZone: string;
  setDeliveryZone: (z: string) => void;
  cartItems: CartItemView[];
  cartCount: number;
  cartSubtotal: number;
  wishlistIds: string[];
  isLoadingCart: boolean;
  addToCart: (input: { productId: string; variantId?: string | null; quantity?: number }) => Promise<boolean>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  toggleSavedForLater: (itemId: string) => Promise<void>;
  updateFarmNote: (farmId: string, note: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  refreshCart: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function AppStateProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const [currency, setCurrencyState] = useState<CurrencyCode>("BDT");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [deliveryZone, setDeliveryZoneState] = useState("Chittagong / Dhaka (Within 25km)");
  const [cartItems, setCartItems] = useState<CartItemView[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [isLoadingCart, setIsLoadingCart] = useState(false);

  useEffect(() => {
    const savedCurrency = localStorage.getItem("ff_currency") as CurrencyCode | null;
    if (savedCurrency === "BDT" || savedCurrency === "USD") {
      setCurrencyState(savedCurrency);
    }
    const savedZone = localStorage.getItem("ff_zone");
    if (savedZone) setDeliveryZoneState(savedZone);

    const savedTheme = localStorage.getItem("ff_theme");
    if (savedTheme === "dark") {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const setCurrency = (c: CurrencyCode) => {
    setCurrencyState(c);
    localStorage.setItem("ff_currency", c);
  };

  const setDeliveryZone = (z: string) => {
    setDeliveryZoneState(z);
    localStorage.setItem("ff_zone", z);
    toast.success(`Delivery hub updated to ${z}`);
  };

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("ff_theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const refreshCart = useCallback(async () => {
    setIsLoadingCart(true);
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items ?? []);
        setWishlistIds(data.wishlistProductIds ?? []);
      }
    } catch {
      // ignore initial offline error
    } finally {
      setIsLoadingCart(false);
    }
  }, []);

  useEffect(() => {
    if (status !== "loading") {
      refreshCart();
    }
  }, [status, session?.user?.id, refreshCart]);

  const addToCart = async ({
    productId,
    variantId,
    quantity = 1,
  }: {
    productId: string;
    variantId?: string | null;
    quantity?: number;
  }) => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, variantId: variantId ?? null, quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not add item to basket");
        return false;
      }
      setCartItems(data.items ?? []);
      toast.success("Added fresh harvest to your basket");
      return true;
    } catch {
      toast.error("Failed to update basket");
      return false;
    }
  };

  const updateCartQty = async (itemId: string, quantity: number) => {
    try {
      const res = await fetch(`/api/cart/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update quantity");
        return;
      }
      setCartItems(data.items ?? []);
    } catch {
      toast.error("Failed to update quantity");
    }
  };

  const removeCartItem = async (itemId: string) => {
    try {
      const res = await fetch(`/api/cart/${itemId}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setCartItems(data.items ?? []);
        toast.success("Item removed from basket");
      }
    } catch {
      toast.error("Failed to remove item");
    }
  };

  const toggleSavedForLater = async (itemId: string) => {
    try {
      const res = await fetch(`/api/cart/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggleSavedForLater: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setCartItems(data.items ?? []);
      }
    } catch {
      toast.error("Could not update saved state");
    }
  };

  const updateFarmNote = async (farmId: string, note: string) => {
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ farmId, farmNote: note }),
      });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items ?? []);
        toast.success("Note saved for grower");
      }
    } catch {
      toast.error("Could not save note");
    }
  };

  const toggleWishlist = async (productId: string) => {
    if (!session?.user) {
      toast.info("Sign in to save items to your wishlist");
      return;
    }
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (res.ok) {
        setWishlistIds(data.wishlistProductIds ?? []);
        toast.success(data.added ? "Saved to wishlist" : "Removed from wishlist");
      }
    } catch {
      toast.error("Could not update wishlist");
    }
  };

  const activeItems = cartItems.filter((i) => !i.savedForLater);
  const cartCount = activeItems.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = activeItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        currency,
        setCurrency,
        theme,
        toggleTheme,
        deliveryZone,
        setDeliveryZone,
        cartItems,
        cartCount,
        cartSubtotal,
        wishlistIds,
        isLoadingCart,
        addToCart,
        updateCartQty,
        removeCartItem,
        toggleSavedForLater,
        updateFarmNote,
        toggleWishlist,
        refreshCart,
      }}
    >
      {children}
      <Toaster richColors position="bottom-right" />
    </AppContext.Provider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AppStateProvider>{children}</AppStateProvider>
    </SessionProvider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
