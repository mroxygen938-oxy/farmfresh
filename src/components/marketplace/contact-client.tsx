"use client";

import React, { useState } from "react";
import { Mail, MapPin, Phone, Send, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export function ContactClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("Order Support & Freshness Guarantee");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to send message");
      } else {
        setSubmitted(true);
        setName("");
        setEmail("");
        setPhone("");
        setMessage("");
        toast.success("Message received! Our marketplace desk will reply shortly.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-margin py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-6">
        <div className="space-y-2">
          <span className="text-label-sm font-bold uppercase tracking-wider text-secondary">
            Direct Support Desk
          </span>
          <h1 className="font-headline-lg text-3xl font-extrabold text-on-surface">
            Contact FarmFresh Operations
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Reach our Dhaka cold-hub dispatch team, farmer onboarding coordinators, or customer quality care.
          </p>
        </div>

        <div className="space-y-4 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm text-body-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface">Central Cold-Hub & Dispatch HQ</p>
              <p className="text-on-surface-variant">House 18, Road 71, Gulshan 2, Dhaka 1212, Bangladesh</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface">Cold Dispatch Hotline (6 AM – 10 PM)</p>
              <p className="text-on-surface-variant">+880 9612-334455</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface">Email Desk</p>
              <p className="text-on-surface-variant">support@farmfresh.com.bd</p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/30 shadow-sm">
        {submitted ? (
          <div className="py-10 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-secondary mx-auto" />
            <h2 className="font-headline-sm font-bold text-on-surface">Thank You for Reaching Out</h2>
            <p className="text-body-sm text-on-surface-variant">
              Your inquiry has been logged in our admin operations queue.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="px-5 py-2 rounded-xl bg-primary text-on-primary text-label-md font-bold"
            >
              Send Another Inquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-label-md font-semibold mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                />
              </div>
              <div>
                <label className="block text-label-md font-semibold mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-label-md font-semibold mb-1">Phone (Optional)</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+88017..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                />
              </div>
              <div>
                <label className="block text-label-md font-semibold mb-1">Inquiry Topic</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
                >
                  <option>Order Support & Freshness Guarantee</option>
                  <option>Farmer Application & Verification</option>
                  <option>Corporate & Restaurant Pantry Supply</option>
                  <option>Payouts & Billing</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-label-md font-semibold mb-1">Message (min 10 chars)</label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us how our team can help..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-primary text-on-primary font-label-md font-bold inline-flex items-center gap-2 hover:bg-primary-container"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Send Message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
