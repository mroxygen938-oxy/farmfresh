import React from "react";
import { Metadata } from "next";
import { SignUpClient } from "@/components/auth/sign-up-client";

export const metadata: Metadata = {
  title: "Sign Up",
  description: "Create a FarmFresh account to shop seasonal local harvests or apply as a verified grower.",
};

export default function SignUpPage() {
  return <SignUpClient />;
}
