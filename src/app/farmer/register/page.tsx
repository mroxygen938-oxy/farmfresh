import React from "react";
import { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FarmerRegisterForm } from "@/components/farmer/farmer-register-form";
import { getSessionUser } from "@/lib/auth";
import Link from "next/link";
import { Sprout, CheckCircle2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Become a Verified Grower",
  description: "Register your farm and submit verification documents to sell directly on FarmFresh.",
};

export default async function FarmerRegisterPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen flex flex-col bg-surface-container-low text-on-surface">
      <SiteHeader />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        <div className="bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
              <Sprout className="w-3.5 h-3.5" />
              Grower Onboarding & Verification
            </span>
            <h1 className="font-headline-lg text-headline-lg font-bold text-primary">
              Partner with FarmFresh Bangladesh
            </h1>
            <p className="text-body-md text-on-surface-variant max-w-2xl">
              Launch your verified digital farm storefront, keep 85% of harvest value, and connect with families across Dhaka and Chittagong.
            </p>
          </div>
          {user?.farmer?.farm && (
            <div className="rounded-xl bg-secondary-container/40 px-4 py-3 text-body-sm shrink-0">
              <div className="flex items-center gap-1.5 font-bold text-primary">
                <CheckCircle2 className="w-4 h-4" />
                Status: {user.farmer.status}
              </div>
              <Link href="/farmer" className="text-label-sm font-bold text-secondary hover:underline">
                Go to Farmer Portal →
              </Link>
            </div>
          )}
        </div>

        <FarmerRegisterForm
          existingUser={user ? { name: user.name, email: user.email, phone: user.phone } : null}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
