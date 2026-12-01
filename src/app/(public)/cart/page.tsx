import React from "react";
import { Metadata } from "next";
import { CartClient } from "@/components/cart/cart-client";

export const metadata: Metadata = {
  title: "Multi-Vendor Shopping Cart",
  description: "Review produce grouped by farm, apply seasonal coupons, and unlock free cold-chain shipping.",
};

export default function CartPage() {
  return <CartClient />;
}
