"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  Mail,
  Lock,
  Smartphone,
  ShieldCheck,
  Sprout,
  Eye,
  EyeOff,
  Loader2,
  KeyRound,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface SignInClientProps {
  callbackUrl?: string;
  googleEnabled: boolean;
  showDevHints: boolean;
}

type RolePersona = "CUSTOMER" | "FARMER" | "ADMIN";

export function SignInClient({ callbackUrl, googleEnabled, showDevHints }: SignInClientProps) {
  const router = useRouter();
  const { refreshCart } = useApp();

  const [persona, setPersona] = useState<RolePersona>("CUSTOMER");
  const [authTab, setAuthTab] = useState<"PASSWORD" | "OTP" | "RESET">("PASSWORD");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // OTP state
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [otpVerifiedEmail, setOtpVerifiedEmail] = useState<string | null>(null);

  // Password reset state
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetStep, setResetStep] = useState<"REQUEST" | "APPLY">("REQUEST");

  const resolveDestination = (userRole?: string) => {
    if (callbackUrl && callbackUrl.startsWith("/")) return callbackUrl;
    if (userRole === "FARMER") return "/farmer";
    if (userRole === "ADMIN" || userRole === "SUPER_ADMIN" || userRole === "STAFF") return "/admin";
    return "/customer";
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (res?.error) {
        toast.error("Invalid email or password, or account is suspended.");
        setSubmitting(false);
        return;
      }

      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await sessionRes.json();
      await refreshCart();
      toast.success("Welcome back to FarmFresh!");
      const dest = resolveDestination(sessionData?.user?.role);
      router.push(dest);
      router.refresh();
    } catch {
      toast.error("Sign in failed. Please try again.");
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async () => {
    if (phone.trim().length < 8) {
      toast.error("Enter a valid Bangladesh phone number");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REQUEST", phone: phone.trim(), purpose: "LOGIN" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to send OTP");
      } else {
        setOtpRequested(true);
        setDevOtpPreview(data.devOtpPreview || null);
        toast.success(data.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "VERIFY", phone: phone.trim(), code: otpCode.trim(), purpose: "LOGIN" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Verification failed");
      } else {
        setOtpVerifiedEmail(data.emailHint || null);
        if (data.emailHint) {
          setEmail(data.emailHint);
          setAuthTab("PASSWORD");
          toast.success("Phone verified! Enter your account password to finish signing in.");
        } else {
          toast.success("Phone verified! Complete sign-up to create an account linked to this number.");
          router.push("/sign-up");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (resetStep === "REQUEST") {
        const res = await fetch("/api/auth/password-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "REQUEST", email: resetEmail }),
        });
        const data = await res.json();
        if (res.ok) {
          if (data.devResetToken) setResetToken(data.devResetToken);
          setResetStep("APPLY");
          toast.success(data.message);
        } else {
          toast.error(data.error || "Unable to initiate reset");
        }
      } else {
        const res = await fetch("/api/auth/password-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "RESET", token: resetToken, newPassword }),
        });
        const data = await res.json();
        if (res.ok) {
          toast.success(data.message);
          setEmail(resetEmail);
          setAuthTab("PASSWORD");
          setResetStep("REQUEST");
        } else {
          toast.error(data.error || "Password reset failed");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDevAccount = (devEmail: string, devPassword: string, targetPersona: RolePersona) => {
    setPersona(targetPersona);
    setEmail(devEmail);
    setPassword(devPassword);
    setAuthTab("PASSWORD");
  };

  return (
    <div className="w-full max-w-5xl bg-surface-container-lowest rounded-2xl overflow-hidden shadow-[0_12px_40px_-8px_rgba(22,101,52,0.12)] border border-outline-variant/30 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Visual Story Panel — matches Stitch farmfresh_sign_in */}
      <div className="relative lg:col-span-5 min-h-[260px] lg:min-h-[600px] bg-primary overflow-hidden flex flex-col justify-between p-8 text-on-primary">
        <img
          src="/images/stitch/img_7440c8da670c.jpg"
          alt="Bangladeshi Organic Tea & Vegetable Grower"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/45 to-primary/40" />

        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 bg-surface-container-lowest/15 backdrop-blur-md px-3 py-1 rounded-full text-label-sm font-semibold">
            <Sprout className="w-3.5 h-3.5 text-secondary-fixed" />
            Verified Harvest Chain
          </span>
          <span className="text-label-sm text-secondary-fixed font-semibold">85% Direct to Farmer</span>
        </div>

        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-secondary-fixed">
            FarmFresh Bangladesh
          </p>
          <h2 className="font-headline-md text-headline-md font-bold leading-snug text-white">
            &ldquo;From Sreemangal orchards and Gazipur soil straight to your dining table within hours of sunrise.&rdquo;
          </h2>
          <div className="pt-3 border-t border-white/20 flex items-center gap-6 text-label-sm text-white/85">
            <div>
              <p className="font-bold text-white">0.00 ppm</p>
              <p className="text-[11px] opacity-80">Lab-Tested Residue</p>
            </div>
            <div>
              <p className="font-bold text-white">4.5 hrs</p>
              <p className="text-[11px] opacity-80">Avg Cold-Chain Transit</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
                Sign In to FarmFresh
              </h1>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Access your household orders, grower portal, or operations desk.
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5 text-primary" />
            </div>
          </div>

          {/* Role Switcher Segmented Control */}
          <div className="p-1 bg-surface-container-low rounded-xl grid grid-cols-3 gap-1 mb-6">
            {[
              { key: "CUSTOMER" as const, label: "Household" },
              { key: "FARMER" as const, label: "Farmer Hub" },
              { key: "ADMIN" as const, label: "Staff & QA" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setPersona(item.key)}
                className={cn(
                  "py-2 text-center font-label-md text-label-md rounded-lg transition-all",
                  persona === item.key
                    ? "bg-surface-container-lowest text-primary shadow-sm font-bold"
                    : "text-on-surface-variant hover:text-on-surface"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Auth Method Tabs */}
          <div className="flex items-center gap-6 mb-6 border-b border-outline-variant/30">
            <button
              type="button"
              onClick={() => setAuthTab("PASSWORD")}
              className={cn(
                "pb-2.5 text-label-md font-semibold transition-colors border-b-2 -mb-px",
                authTab === "PASSWORD"
                  ? "text-primary border-primary font-bold"
                  : "text-on-surface-variant border-transparent hover:text-on-surface"
              )}
            >
              Email & Password
            </button>
            <button
              type="button"
              onClick={() => setAuthTab("OTP")}
              className={cn(
                "pb-2.5 text-label-md font-semibold transition-colors border-b-2 -mb-px",
                authTab === "OTP"
                  ? "text-primary border-primary font-bold"
                  : "text-on-surface-variant border-transparent hover:text-on-surface"
              )}
            >
              Quick Mobile OTP
            </button>
            <button
              type="button"
              onClick={() => setAuthTab("RESET")}
              className={cn(
                "pb-2.5 text-label-md font-semibold transition-colors border-b-2 -mb-px",
                authTab === "RESET"
                  ? "text-primary border-primary font-bold"
                  : "text-on-surface-variant border-transparent hover:text-on-surface"
              )}
            >
              Reset Password
            </button>
          </div>

          {authTab === "PASSWORD" && (
            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              {otpVerifiedEmail && (
                <div className="flex items-center gap-2 rounded-lg bg-secondary-container/40 px-3 py-2 text-body-sm text-primary">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Mobile verified for {otpVerifiedEmail}. Confirm password to enter.</span>
                </div>
              )}

              <div>
                <label className="block font-label-md text-label-md font-semibold mb-1.5" htmlFor="signin-email">
                  Email Address
                </label>
                <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 focus-within:border-primary focus-within:bg-surface-container-lowest transition-all">
                  <Mail className="w-4 h-4 text-on-surface-variant ml-3.5 mr-2 shrink-0" />
                  <input
                    id="signin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sabera@farmfresh.com.bd"
                    className="w-full bg-transparent py-3 pr-4 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-label-md text-label-md font-semibold" htmlFor="signin-password">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setAuthTab("RESET")}
                    className="text-label-sm font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 focus-within:border-primary focus-within:bg-surface-container-lowest transition-all">
                  <Lock className="w-4 h-4 text-on-surface-variant ml-3.5 mr-2 shrink-0" />
                  <input
                    id="signin-password"
                    type={showPwd ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-transparent py-3 pr-10 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Toggle password visibility"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 text-on-surface-variant hover:text-on-surface"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors font-label-md font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  Sign In as {persona === "FARMER" ? "Farmer" : persona === "ADMIN" ? "Staff / Admin" : "Customer"}
                </span>
              </button>

              {googleEnabled && (
                <button
                  type="button"
                  onClick={() => signIn("google", { callbackUrl: callbackUrl || "/" })}
                  className="w-full py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low transition-colors text-label-md font-semibold flex items-center justify-center gap-2"
                >
                  Continue with Google
                </button>
              )}
            </form>
          )}

          {authTab === "OTP" && (
            <div className="space-y-4">
              <div>
                <label className="block font-label-md text-label-md font-semibold mb-1.5" htmlFor="otp-phone">
                  Mobile Number
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
                    <Smartphone className="w-4 h-4 text-on-surface-variant mr-2 shrink-0" />
                    <input
                      id="otp-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+8801712894562"
                      className="w-full bg-transparent py-3 text-body-md focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleRequestOtp}
                    className="px-4 py-3 rounded-lg bg-secondary-container text-on-secondary-container font-label-md font-bold hover:opacity-90 shrink-0"
                  >
                    Send OTP
                  </button>
                </div>
              </div>

              {otpRequested && (
                <div className="space-y-3">
                  {devOtpPreview && (
                    <div className="rounded-lg bg-tertiary-fixed/50 text-on-tertiary-fixed px-3 py-2 text-body-sm font-medium">
                      Local Dev OTP Code: <span className="font-bold tracking-widest">{devOtpPreview}</span>
                    </div>
                  )}
                  <div>
                    <label className="block font-label-md text-label-md font-semibold mb-1.5" htmlFor="otp-input">
                      6-Digit Verification Code
                    </label>
                    <input
                      id="otp-input"
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="w-full bg-surface-container-low rounded-lg border border-outline-variant/40 px-4 py-3 text-body-md tracking-widest focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={submitting || otpCode.length < 4}
                    onClick={handleVerifyOtp}
                    className="w-full py-3 rounded-lg bg-primary text-on-primary font-label-md font-bold flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Verify Mobile Code
                  </button>
                </div>
              )}
            </div>
          )}

          {authTab === "RESET" && (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <div>
                <label className="block font-label-md text-label-md font-semibold mb-1.5" htmlFor="reset-email">
                  Account Email
                </label>
                <div className="relative flex items-center bg-surface-container-low rounded-lg border border-outline-variant/40 px-3">
                  <KeyRound className="w-4 h-4 text-on-surface-variant mr-2 shrink-0" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your registered email"
                    className="w-full bg-transparent py-3 text-body-md focus:outline-none"
                  />
                </div>
              </div>

              {resetStep === "APPLY" && (
                <>
                  <div>
                    <label className="block font-label-md text-label-md font-semibold mb-1.5">
                      Reset Token
                    </label>
                    <input
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="w-full bg-surface-container-low rounded-lg border border-outline-variant/40 px-3 py-2.5 text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-label-md text-label-md font-semibold mb-1.5">
                      New Password (8+ chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-surface-container-low rounded-lg border border-outline-variant/40 px-3 py-2.5 text-body-sm"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-primary text-on-primary font-label-md font-bold"
              >
                {resetStep === "REQUEST" ? "Request Password Reset" : "Update Password"}
              </button>
            </form>
          )}

          {showDevHints && (
            <div className="mt-6 rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/30">
              <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                Development Quick-Fill Seed Accounts
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fillDevAccount("sabera@farmfresh.com.bd", "Customer@FarmFresh2025!", "CUSTOMER")}
                  className="px-2.5 py-1 rounded-md bg-surface-container-lowest border border-outline-variant/40 text-label-sm font-medium hover:border-primary"
                >
                  Customer (Sabera)
                </button>
                <button
                  type="button"
                  onClick={() => fillDevAccount("tariqul@farmfresh.com.bd", "Farmer@FarmFresh2025!", "FARMER")}
                  className="px-2.5 py-1 rounded-md bg-surface-container-lowest border border-outline-variant/40 text-label-sm font-medium hover:border-primary"
                >
                  Farmer (Green Valley)
                </button>
                <button
                  type="button"
                  onClick={() => fillDevAccount("admin@farmfresh.com.bd", "Admin@FarmFresh2025!", "ADMIN")}
                  className="px-2.5 py-1 rounded-md bg-surface-container-lowest border border-outline-variant/40 text-label-sm font-medium hover:border-primary"
                >
                  Super Admin
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 pt-5 border-t border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm">
          <span className="text-on-surface-variant">
            New to FarmFresh?{" "}
            <Link href="/sign-up" className="text-primary font-bold hover:underline">
              Create an account
            </Link>
          </span>
          <Link href="/farmer/register" className="text-secondary font-bold hover:underline">
            Apply as a Verified Grower →
          </Link>
        </div>
      </div>
    </div>
  );
}
