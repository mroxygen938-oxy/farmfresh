import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loadCheckoutPageData } from "@/lib/checkout/load-checkout-props";
import { CheckoutClient } from "@/components/checkout/checkout-client";

export const metadata: Metadata = {
  title: "Step 2: Farm Dispatch Windows | Checkout",
  description: "Choose independent farm-direct cold-chain transit slots per harvest partner.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutDispatchPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?callbackUrl=/checkout/dispatch");
  const props = await loadCheckoutPageData(user);
  return <CheckoutClient initialStep={2} {...props} />;
}
