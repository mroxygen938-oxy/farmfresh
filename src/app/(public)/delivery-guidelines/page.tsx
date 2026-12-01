import React from "react";
import { Metadata } from "next";
import FaqsPage from "@/app/(public)/faqs/page";

export const metadata: Metadata = {
  title: "Delivery Guidelines & Cold-Chain SLAs",
  description: "Delivery zones, dispatch slots, and free delivery minimums for FarmFresh.",
};

export const dynamic = "force-dynamic";

export default function DeliveryGuidelinesPage() {
  return <FaqsPage />;
}
