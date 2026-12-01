"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  Upload,
  Sprout,
  FileCheck,
  Loader2,
  Landmark,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface FarmerRegisterFormProps {
  existingUser?: {
    name: string;
    email: string;
    phone?: string | null;
  } | null;
}

const FARMING_METHOD_OPTIONS = [
  "Certified Organic",
  "Vermicompost Living Soil",
  "Drip Irrigation",
  "Bio-Pesticide Only",
  "Wild / Forest Harvest",
  "Free-Range Pasture",
];

const CATEGORY_OPTIONS = [
  "Vegetables",
  "Fruits",
  "Leafy Greens",
  "Roots & Tubers",
  "Herbs",
  "Grains & Pulses",
  "Honey & Natural Foods",
  "Organic Eggs",
];

interface UploadedDoc {
  type: "NATIONAL_ID" | "ORGANIC_CERTIFICATE" | "LAND_DEED" | "LAB_REPORT" | "TRADE_LICENSE" | "OTHER";
  title: string;
  fileUrl: string;
  mimeType: string;
}

export function FarmerRegisterForm({ existingUser }: FarmerRegisterFormProps) {
  const router = useRouter();

  const [name, setName] = useState(existingUser?.name || "");
  const [email, setEmail] = useState(existingUser?.email || "");
  const [phone, setPhone] = useState(existingUser?.phone || "+88017");
  const [password, setPassword] = useState("");
  const [farmName, setFarmName] = useState("");
  const [district, setDistrict] = useState("Gazipur");
  const [city, setCity] = useState("Joydebpur");
  const [farmAddress, setFarmAddress] = useState("");
  const [description, setDescription] = useState("");
  const [farmingMethods, setFarmingMethods] = useState<string[]>(["Certified Organic", "Vermicompost Living Soil"]);
  const [produceCategories, setProduceCategories] = useState<string[]>(["Vegetables", "Leafy Greens"]);
  const [payoutMethod, setPayoutMethod] = useState<"BKASH" | "NAGAD" | "ROCKET" | "BANK_TRANSFER">("BKASH");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [applicationNotes, setApplicationNotes] = useState("");

  const [bannerImage, setBannerImage] = useState("/images/stitch/img_d51cca4ab844.jpg");
  const [profileImage, setProfileImage] = useState("/images/stitch/img_9fb30ca9f284.jpg");
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handleFileUpload = async (
    file: File,
    folder: "documents" | "farms",
    onDone: (url: string, mimeType: string) => void
  ) => {
    setUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Upload failed");
      } else {
        onDone(data.url, file.type || "application/octet-stream");
        toast.success(`Uploaded ${file.name}`);
      }
    } catch {
      toast.error("File upload error");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/farmer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          ...(existingUser ? {} : { password }),
          farmName,
          district,
          city,
          farmAddress,
          description,
          farmingMethods,
          produceCategories,
          payoutMethod,
          payoutAccountName,
          payoutAccountNumber,
          bannerImage,
          profileImage,
          applicationNotes,
          documents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit application");
        setSubmitting(false);
        return;
      }

      if (!existingUser && password) {
        await signIn("credentials", { email, password, redirect: false });
      }
      toast.success("Application submitted! Our agronomy team will verify your farm.");
      router.push("/farmer");
      router.refresh();
    } catch {
      toast.error("Application submission failed");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Grower Identity & Account */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-primary font-headline-sm font-bold">
          <Sprout className="w-5 h-5" />
          <h2>1. Grower Identity & Account</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-label-md font-semibold mb-1">Lead Grower Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tariqul Islam"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1">Email Address</label>
            <input
              type="email"
              required
              readOnly={Boolean(existingUser)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="farmer@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm read-only:opacity-75"
            />
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1">Contact Mobile (+880)</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+8801711223344"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
          {!existingUser && (
            <div>
              <label className="block font-label-md font-semibold mb-1">Portal Password (8+ chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
              />
            </div>
          )}
        </div>
      </div>

      {/* Farm Profile */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <h2 className="font-headline-sm font-bold text-primary">2. Farm Profile & Practices</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label className="block font-label-md font-semibold mb-1">Farm / Collective Name</label>
            <input
              type="text"
              required
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              placeholder="e.g. Padma Delta Organics"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1">District</label>
            <input
              type="text"
              required
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1">Upazila / City</label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
        </div>

        <div>
          <label className="block font-label-md font-semibold mb-1">Full Farm Location / Road</label>
          <input
            type="text"
            required
            value={farmAddress}
            onChange={(e) => setFarmAddress(e.target.value)}
            placeholder="Plot / Village / Union / Highway Reference"
            className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
          />
        </div>

        <div>
          <label className="block font-label-md font-semibold mb-1">
            Farm Story & Cultivation Practices (min 20 chars)
          </label>
          <textarea
            required
            minLength={20}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell households about your soil stewardship, harvest timing, and chemical-free inputs..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-label-md font-semibold mb-2">Farming Methods</label>
            <div className="flex flex-wrap gap-2">
              {FARMING_METHOD_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleItem(farmingMethods, setFarmingMethods, m)}
                  className={`px-3 py-1.5 rounded-full text-label-sm font-semibold border transition-all ${
                    farmingMethods.includes(m)
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface-container-low text-on-surface border-outline-variant/40"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-label-md font-semibold mb-2">Produce Categories</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleItem(produceCategories, setProduceCategories, c)}
                  className={`px-3 py-1.5 rounded-full text-label-sm font-semibold border transition-all ${
                    produceCategories.includes(c)
                      ? "bg-secondary text-on-secondary border-secondary"
                      : "bg-surface-container-low text-on-surface border-outline-variant/40"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block font-label-md font-semibold mb-1.5">Farm Banner Photo</label>
            <div className="flex items-center gap-3">
              <img src={bannerImage} alt="Farm banner" className="w-20 h-14 rounded-lg object-cover border" />
              <label className="px-3.5 py-2 rounded-lg bg-surface-container text-primary text-label-sm font-bold cursor-pointer hover:bg-surface-container-high inline-flex items-center gap-1.5">
                <Upload className="w-4 h-4" />
                Upload Banner
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, "farms", (url) => setBannerImage(url));
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1.5">Farmer / Farm Profile Photo</label>
            <div className="flex items-center gap-3">
              <img src={profileImage} alt="Profile" className="w-14 h-14 rounded-full object-cover border" />
              <label className="px-3.5 py-2 rounded-lg bg-surface-container text-primary text-label-sm font-bold cursor-pointer hover:bg-surface-container-high inline-flex items-center gap-1.5">
                <Upload className="w-4 h-4" />
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, "farms", (url) => setProfileImage(url));
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Verification Documents & Payouts */}
      <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-primary font-headline-sm font-bold">
          <FileCheck className="w-5 h-5" />
          <h2>3. Verification Documents & Payout Settlement</h2>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          Upload National ID, land ownership deed, or organic certification (JPG/PNG/WebP/PDF) for admin approval. Unapproved storefronts remain hidden from checkout until approved.
        </p>

        <div className="flex flex-wrap gap-3">
          {(["NATIONAL_ID", "ORGANIC_CERTIFICATE", "LAND_DEED", "LAB_REPORT"] as const).map((docType) => (
            <label
              key={docType}
              className="px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant/50 hover:border-primary text-label-sm font-semibold cursor-pointer inline-flex items-center gap-2"
            >
              <Upload className="w-4 h-4 text-primary" />
              Add {docType.replace(/_/g, " ")}
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleFileUpload(file, "documents", (fileUrl, mimeType) => {
                      setDocuments((prev) => [
                        ...prev,
                        { type: docType, title: file.name, fileUrl, mimeType },
                      ]);
                    });
                  }
                }}
              />
            </label>
          ))}
        </div>

        {documents.length > 0 && (
          <div className="space-y-2">
            {documents.map((d, i) => (
              <div
                key={`${d.fileUrl}-${i}`}
                className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-secondary-container/25 border border-secondary/20 text-body-sm"
              >
                <div>
                  <span className="font-bold text-primary mr-2">[{d.type}]</span>
                  <span>{d.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDocuments((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-error hover:opacity-80"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-outline-variant/20">
          <div>
            <label className="block font-label-md font-semibold mb-1">Payout Method</label>
            <select
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value as typeof payoutMethod)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            >
              <option value="BKASH">bKash Merchant / Personal</option>
              <option value="NAGAD">Nagad Wallet</option>
              <option value="ROCKET">Rocket Account</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </select>
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1">Account Holder Name</label>
            <input
              type="text"
              required
              value={payoutAccountName}
              onChange={(e) => setPayoutAccountName(e.target.value)}
              placeholder="Account Name"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label-md font-semibold mb-1">Wallet / Account Number</label>
            <input
              type="text"
              required
              minLength={6}
              value={payoutAccountNumber}
              onChange={(e) => setPayoutAccountNumber(e.target.value)}
              placeholder="017XXXXXXXX or Bank A/C"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
            />
          </div>
        </div>

        <div>
          <label className="block font-label-md font-semibold mb-1">Additional Agronomist / Reviewer Notes</label>
          <input
            type="text"
            value={applicationNotes}
            onChange={(e) => setApplicationNotes(e.target.value)}
            placeholder="Best time for field inspection, current harvest cycle, etc."
            className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-body-sm"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-primary text-on-primary p-6 rounded-2xl shadow-md">
        <div className="flex items-center gap-3">
          <Landmark className="w-6 h-6 text-secondary-fixed shrink-0" />
          <div>
            <p className="font-headline-sm font-bold">85% Direct Farm Revenue Share</p>
            <p className="text-body-sm text-white/80">
              Verified growers receive automatic ledger settlements upon cold-chain delivery.
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || uploadingDoc}
          className="px-6 py-3 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md font-bold hover:opacity-95 transition-opacity inline-flex items-center gap-2 shrink-0 disabled:opacity-60"
        >
          {(submitting || uploadingDoc) && <Loader2 className="w-4 h-4 animate-spin" />}
          <ShieldCheck className="w-4 h-4" />
          Submit Verification Application
        </button>
      </div>
    </form>
  );
}
