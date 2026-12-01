import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loadCheckoutPageData } from "@/lib/checkout/load-checkout-props";
import { CheckoutClient } from "@/components/checkout/checkout-client";

export const metadata: Metadata = {
  title: "Step 3: Payment & Circular Eco-Deposit | Checkout",
  description: "Select your payment settlement method, reusable packaging eco-deposit, and grower tip.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPaymentPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?callbackUrl=/checkout/payment");
  const props = await loadCheckoutPageData(user);
  return <CheckoutClient initialStep={3} {...props} />;
}
