import React from "react";
import { Metadata } from "next";
import { SignInClient } from "@/components/auth/sign-in-client";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your FarmFresh customer, grower, or staff account.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  const showDevHints = process.env.NODE_ENV !== "production";

  return (
    <SignInClient
      callbackUrl={params.callbackUrl}
      googleEnabled={googleEnabled}
      showDevHints={showDevHints}
    />
  );
}
