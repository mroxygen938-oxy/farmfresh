import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loadCheckoutPageData } from "@/lib/checkout/load-checkout-props";
import { CheckoutClient } from "@/components/checkout/checkout-client";

export const metadata: Metadata = {
  title: "Step 4: Review & Place Order | Checkout",
  description: "Final verification of address, multi-farm dispatch windows, and direct harvest order placement.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutReviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?callbackUrl=/checkout/review");
  const props = await loadCheckoutPageData(user);
  return <CheckoutClient initialStep={4} {...props} />;
}
