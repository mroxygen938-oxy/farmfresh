import React from "react";
import { Metadata } from "next";
import { ContactClient } from "@/components/marketplace/contact-client";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact the FarmFresh operations, logistics, and grower support desk.",
};

export default function ContactPage() {
  return <ContactClient />;
}
