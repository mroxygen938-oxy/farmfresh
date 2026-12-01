"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  User,
  Mail,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Sprout,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

const DELIVERY_ZONES = [
  "Dhaka Metro — Gulshan / Banani / Baridhara",
  "Dhaka South — Dhanmondi / Lalmatia",
  "Dhaka North — Uttara / Mirpur",
  "Gazipur / Savar Direct Farm Perimeter",
  "Chittagong Metro — Khulshi / Agrabad",
  "Sylhet / Rajshahi / Khulna Hub",
];

export function SignUpClient() {
  const router = useRouter();
  const { refreshCart } = useApp();

  const [role, setRole] = useState<"CUSTOMER" | "FARMER">("CUSTOMER");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryZone, setDeliveryZone] = useState(DELIVERY_ZONES[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;
    return score;
  }, [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const normalizedPhone = phone.trim() ? (phone.startsWith("+") ? phone.trim() : `+880${phone.trim()}`) : "";
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: normalizedPhone,
          password,
          preferredDeliveryZone: deliveryZone,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not create account");
        setSubmitting(false);
        return;
      }

      const loginRes = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (loginRes?.error) {
        toast.success("Account created! Please sign in.");
        router.push("/sign-in");
        return;
      }

      await refreshCart();
      toast.success("Welcome to FarmFresh!");
      if (role === "FARMER") {
        router.push("/farmer/register");
      } else {
        router.push("/customer");
      }
      router.refresh();
    } catch {
      toast.error("Registration failed. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-5xl bg-surface-container-lowest rounded-2xl overflow-hidden shadow-[0_12px_40px_-8px_rgba(22,101,52,0.12)] border border-outline-variant/30 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Narrative Panel */}
      <div className="relative lg:col-span-5 min-h-[260px] lg:min-h-[640px] bg-primary overflow-hidden flex flex-col justify-between p-8 text-on-primary">
        <img
          src="/images/stitch/img_1fec337dc073.jpg"
          alt="Harvest Subscription Box"
          className="absolute inset-0 w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/55 to-primary/45" />

        <div className="relative z-10 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 bg-surface-container-lowest/15 backdrop-blur-md px-3 py-1 rounded-full text-label-sm font-semibold">
            <Sprout className="w-3.5 h-3.5 text-secondary-fixed" />
            Join 14,500+ Households
          </span>
        </div>

        <div className="relative z-10 space-y-4">
          <h2 className="font-headline-md text-headline-md font-bold text-white leading-snug">
            Harvest-to-door produce from verified Bangladeshi farms.
          </h2>
          <ul className="space-y-2.5 text-body-sm text-white/90">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0" />
              Multi-farm unified basket with single checkout
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0" />
              Save up to 15% with recurring weekly harvest boxes
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0" />
              Direct farm pricing — 85% goes straight to growers
            </li>
          </ul>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 p-6 sm:p-10">
        <div className="mb-6">
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Create Your FarmFresh Account
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Register as a household buyer or start your grower storefront application.
          </p>
        </div>

        {/* Account Type Switch */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => setRole("CUSTOMER")}
            className={cn(
              "p-3 rounded-xl border text-left transition-all",
              role === "CUSTOMER"
                ? "border-primary bg-secondary-container/25 shadow-sm"
                : "border-outline-variant/40 bg-surface-container-low hover:border-outline"
            )}
          >
            <p className="font-label-md font-bold text-on-surface">Household Buyer</p>
            <p className="text-label-sm text-on-surface-variant">Order produce & weekly boxes</p>
          </button>
          <button
            type="button"
            onClick={() => setRole("FARMER")}
            className={cn(
              "p-3 rounded-xl border text-left transition-all",
              role === "FARMER"
                ? "border-primary bg-secondary-container/25 shadow-sm"
                : "border-outline-variant/40 bg-surface-container-low hover:border-outline"
            )}
          >
            <p className="font-label-md font-bold text-on-surface">Farmer / Grower</p>
            <p className="text-label-sm text-on-surface-variant">Open your farm storefront</p>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-label-md font-semibold mb-1" htmlFor="signup-name">
              Full Name
            </label>
            <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
              <User className="w-4 h-4 text-on-surface-variant mr-2 shrink-0" />
              <input
                id="signup-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Sabera Zaki"
                className="w-full bg-transparent py-2.5 text-body-sm focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label-md font-semibold mb-1" htmlFor="signup-phone">
                Mobile Number (+880)
              </label>
              <div className="flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
                <span className="text-label-md font-bold text-on-surface-variant mr-2">+880</span>
                <input
                  id="signup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="1712345678"
                  className="w-full bg-transparent py-2.5 text-body-sm focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-label-md font-semibold mb-1" htmlFor="signup-zone">
                Primary Delivery Zone
              </label>
              <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
                <MapPin className="w-4 h-4 text-on-surface-variant mr-2 shrink-0" />
                <select
                  id="signup-zone"
                  value={deliveryZone}
                  onChange={(e) => setDeliveryZone(e.target.value)}
                  className="w-full bg-transparent py-2.5 text-body-sm focus:outline-none"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-label-md font-semibold mb-1" htmlFor="signup-email">
              Email Address
            </label>
            <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
              <Mail className="w-4 h-4 text-on-surface-variant mr-2 shrink-0" />
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent py-2.5 text-body-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-label-md font-semibold" htmlFor="signup-password">
                Create Password
              </label>
              <span className="text-label-sm text-on-surface-variant">
                {strength === 0 ? "Min 8 chars" : strength === 1 ? "Fair" : strength === 2 ? "Good" : "Strong"}
              </span>
            </div>
            <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
              <Lock className="w-4 h-4 text-on-surface-variant mr-2 shrink-0" />
              <input
                id="signup-password"
                type={showPwd ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-transparent py-2.5 pr-8 text-body-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="text-on-surface-variant hover:text-on-surface"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mt-2">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={cn(
                    "h-1.5 rounded-full transition-colors",
                    strength >= step
                      ? strength === 1
                        ? "bg-amber-500"
                        : "bg-secondary"
                      : "bg-surface-container-high"
                  )}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors font-label-md font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {role === "FARMER" ? "Create Account & Continue to Farm Verification" : "Create Household Account"}
            </span>
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-outline-variant/30 flex items-center justify-between text-body-sm">
          <span className="text-on-surface-variant">
            Already registered?{" "}
            <Link href="/sign-in" className="text-primary font-bold hover:underline">
              Sign In
            </Link>
          </span>
          <span className="inline-flex items-center gap-1 text-label-sm text-secondary font-semibold">
            <ShieldCheck className="w-4 h-4" />
            Protected by RBAC
          </span>
        </div>
      </div>
    </div>
  );
}
