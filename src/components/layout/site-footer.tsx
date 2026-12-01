"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Share2, MessageCircle, Mail } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/layout/brand-logo";

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Subscribed to weekly harvest alerts!");
        setEmail("");
      } else {
        toast.error(data.error || "Please enter a valid email address");
      }
    } catch {
      toast.error("Unable to subscribe right now");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="w-full bg-surface-container-low text-on-surface mt-auto border-t border-outline-variant/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-margin pt-space-xl pb-space-lg">
        {/* Newsletter Callout */}
        <div className="bg-surface-container-lowest rounded-xl p-space-lg mb-space-xl shadow-[0_4px_20px_-2px_rgba(22,101,52,0.05)] border border-outline-variant/30 flex flex-col md:flex-row items-center justify-between gap-space-md">
          <div>
            <h4 className="font-headline-sm text-headline-sm text-primary font-bold mb-1">
              Get weekly harvest updates and seasonal recipes
            </h4>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Connect directly with harvest timetables, local growers, and peak flavor alerts.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="flex w-full md:w-auto items-center gap-2">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full md:w-80 px-4 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/50 text-on-surface text-body-sm placeholder:text-on-surface-variant outline-none focus:border-primary"
              placeholder="Enter your email address"
              type="email"
              required
            />
            <button
              disabled={submitting}
              className="px-6 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors font-label-md text-label-md font-semibold whitespace-nowrap disabled:opacity-50"
              type="submit"
            >
              {submitting ? "Joining..." : "Subscribe"}
            </button>
          </form>
        </div>

        {/* Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-space-lg pb-space-xl border-b border-outline-variant/30">
          <div className="lg:col-span-2 space-y-space-md">
            <BrandLogo />
            <p className="font-body-sm text-body-sm text-on-surface-variant max-w-sm">
              Fresh From the Farm. Delivered to You. Connecting local sustainable growers directly with health-conscious families.
            </p>
            <div className="flex items-center gap-2 text-primary">
              <Link
                href="/about"
                aria-label="Share"
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-secondary-container hover:text-on-secondary-container transition-colors"
              >
                <Share2 className="w-4 h-4" />
              </Link>
              <Link
                href="/contact"
                aria-label="Chat"
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-secondary-container hover:text-on-secondary-container transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
              </Link>
              <Link
                href="/contact"
                aria-label="Mail"
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-secondary-container hover:text-on-secondary-container transition-colors"
              >
                <Mail className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div>
            <h5 className="font-label-lg text-label-lg font-bold text-on-surface mb-3">Shop</h5>
            <ul className="space-y-2 font-body-sm text-body-sm text-on-surface-variant">
              <li><Link className="hover:text-primary transition-colors" href="/shop?category=fresh-fruits">Fresh Fruits</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/shop?category=crisp-vegetables">Crisp Vegetables</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/shop?category=leafy-greens">Leafy Greens</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/shop?seasonal=true">Seasonal Harvest</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/shop?category=dairy-and-honey">Dairy &amp; Honey</Link></li>
            </ul>
          </div>

          <div>
            <h5 className="font-label-lg text-label-lg font-bold text-on-surface mb-3">Farms</h5>
            <ul className="space-y-2 font-body-sm text-body-sm text-on-surface-variant">
              <li><Link className="hover:text-primary transition-colors" href="/farms">Explore Farms</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/farms?organic=true">Verified Sellers</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/categories">Terroir Directory</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/harvest-calendar">Harvest Calendar</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/recipes">Recipes &amp; Pairings</Link></li>
            </ul>
          </div>

          <div>
            <h5 className="font-label-lg text-label-lg font-bold text-on-surface mb-3">For Farmers</h5>
            <ul className="space-y-2 font-body-sm text-body-sm text-on-surface-variant">
              <li><Link className="hover:text-primary transition-colors" href="/farmer/register">Become a Seller</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/legal/seller-terms">Seller Guidelines</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/farmer">Farmer Portal</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/delivery-guidelines">Cold-Chain Logistics</Link></li>
            </ul>
          </div>

          <div>
            <h5 className="font-label-lg text-label-lg font-bold text-on-surface mb-3">Company &amp; Support</h5>
            <ul className="space-y-2 font-body-sm text-body-sm text-on-surface-variant">
              <li><Link className="hover:text-primary transition-colors" href="/about">About Us</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/faqs">FAQ</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/delivery-guidelines">Delivery Policy</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/legal/refund-policy">Refund Policy</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/legal/terms">Terms &amp; Privacy</Link></li>
              <li><Link className="hover:text-primary transition-colors" href="/contact">Contact</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-space-lg flex flex-col sm:flex-row items-center justify-between gap-space-md font-body-sm text-body-sm text-on-surface-variant">
          <div>© {new Date().getFullYear()} FarmFresh. All rights reserved. Connecting harvest and homes sustainably.</div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-outline">
              Payment Architecture:
            </span>
            <span className="px-2 py-1 bg-secondary-container text-on-secondary-container rounded font-label-sm font-bold">
              Cash on Delivery
            </span>
            <span className="px-2 py-1 bg-surface-container rounded font-label-sm text-on-surface font-semibold">bKash</span>
            <span className="px-2 py-1 bg-surface-container rounded font-label-sm text-on-surface font-semibold">Nagad</span>
            <span className="px-2 py-1 bg-surface-container rounded font-label-sm text-on-surface font-semibold">Visa / MC</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
