import React from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loadCheckoutPageData } from "@/lib/checkout/load-checkout-props";
import { CheckoutClient } from "@/components/checkout/checkout-client";
import type { CheckoutStepNumber } from "@/components/checkout/checkout-stepper";

export const metadata: Metadata = {
  title: "4-Step Multi-Vendor Checkout",
  description: "Complete your FarmFresh harvest order with farm-by-farm delivery windows.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/sign-in?callbackUrl=/checkout");
  }

  const sp = await searchParams;
  const rawStep = Number(sp.step || 1);
  const initialStep: CheckoutStepNumber =
    rawStep === 2 || rawStep === 3 || rawStep === 4 ? rawStep : 1;

  const props = await loadCheckoutPageData(user);
  return <CheckoutClient initialStep={initialStep} {...props} />;
}
