"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  ShieldAlert,
  FileText,
  ExternalLink,
  Search,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface AdminFarmerRow {
  id: string;
  status: string;
  availableBalance: number;
  pendingBalance: number;
  commissionRateOverride: number | null;
  user: { id: string; name: string; email: string; phone: string | null };
  farm: {
    id: string;
    name: string;
    slug: string;
    district: string;
    isVerified: boolean;
    isFeatured: boolean;
    isOrganicCertified: boolean;
    productCount: number;
  } | null;
  documents: {
    id: string;
    type: string;
    title: string;
    fileUrl: string;
    verificationStatus: string;
  }[];
}

export function AdminFarmersTab({
  farmers: initialFarmers,
  canApprove,
}: {
  farmers: AdminFarmerRow[];
  canApprove: boolean;
}) {
  const [farmers, setFarmers] = useState(initialFarmers);
  const [filter, setFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const visible = farmers.filter((f) => {
    if (filter !== "ALL" && f.status !== filter) return false;
    if (
      q.trim() &&
      !f.user.name.toLowerCase().includes(q.toLowerCase()) &&
      !(f.farm?.name || "").toLowerCase().includes(q.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleAction = async (
    farmerId: string,
    action: "APPROVE" | "REJECT" | "SUSPEND" | "REACTIVATE" | "UNDER_REVIEW",
    reason?: string
  ) => {
    setBusyId(farmerId);
    try {
      const res = await fetch("/api/admin/farmers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ farmerId, action, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Action failed");
      } else {
        const nextStatus =
          action === "APPROVE" || action === "REACTIVATE"
            ? "APPROVED"
            : action === "UNDER_REVIEW"
            ? "UNDER_REVIEW"
            : action === "SUSPEND"
            ? "SUSPENDED"
            : "REJECTED";
        setFarmers((prev) =>
          prev.map((f) =>
            f.id === farmerId
              ? {
                  ...f,
                  status: nextStatus,
                  farm: f.farm
                    ? { ...f.farm, isVerified: nextStatus === "APPROVED" }
                    : null,
                }
              : f
          )
        );
        toast.success(`Farmer status changed to ${nextStatus}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyDoc = async (
    farmerId: string,
    documentId: string,
    documentStatus: "VERIFIED" | "REJECTED"
  ) => {
    const res = await fetch("/api/admin/farmers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ farmerId, action: "VERIFY_DOCUMENT", documentId, documentStatus }),
    });
    if (res.ok) {
      setFarmers((prev) =>
        prev.map((f) =>
          f.id === farmerId
            ? {
                ...f,
                documents: f.documents.map((d) =>
                  d.id === documentId ? { ...d, verificationStatus: documentStatus } : d
                ),
              }
            : f
        )
      );
      toast.success(`Document ${documentStatus.toLowerCase()}`);
    }
  };

  const handleToggleFeatured = async (farmerId: string, currentFeatured: boolean) => {
    const res = await fetch("/api/admin/farmers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        farmerId,
        action: "UPDATE_FLAGS",
        isFeatured: !currentFeatured,
      }),
    });
    if (res.ok) {
      setFarmers((prev) =>
        prev.map((f) =>
          f.id === farmerId && f.farm
            ? { ...f, farm: { ...f.farm, isFeatured: !currentFeatured } }
            : f
        )
      );
      toast.success("Farm spotlight flag updated");
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-surface-container-low rounded-xl px-3 py-2 border border-outline-variant/40 w-full sm:w-72">
          <Search className="w-4 h-4 text-on-surface-variant" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search farmer or farm name..."
            className="w-full bg-transparent text-xs focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-bold border",
                filter === st
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
              )}
            >
              {st.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {visible.map((f) => (
          <div
            key={f.id}
            className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="font-headline-sm font-bold text-on-surface">
                    {f.farm?.name || "Unnamed Application"}
                  </h3>
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full text-[11px] font-bold",
                      f.status === "APPROVED"
                        ? "bg-secondary-container text-on-secondary-container"
                        : f.status === "SUBMITTED" || f.status === "UNDER_REVIEW"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-error-container text-on-error-container"
                    )}
                  >
                    {f.status}
                  </span>
                  {f.farm?.isFeatured && (
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold inline-flex items-center gap-1">
                      <Star className="w-3 h-3 fill-current" /> Featured
                    </span>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant">
                  Lead: <strong>{f.user.name}</strong> ({f.user.email}) • {f.farm?.district || "Bangladesh"} •{" "}
                  {f.farm?.productCount ?? 0} SKUs
                </p>
              </div>

              {canApprove && (
                <div className="flex flex-wrap gap-2">
                  {f.farm && (
                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(f.id, f.farm!.isFeatured)}
                      className="px-3 py-1.5 rounded-lg border text-xs font-bold"
                    >
                      {f.farm.isFeatured ? "Unfeature" : "Feature Farm"}
                    </button>
                  )}
                  {f.status !== "APPROVED" && (
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => handleAction(f.id, "APPROVE")}
                      className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Farm
                    </button>
                  )}
                  {f.status === "SUBMITTED" && (
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => handleAction(f.id, "REJECT", "Verification documents incomplete")}
                      className="px-3.5 py-1.5 rounded-lg bg-error-container text-error text-xs font-bold inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  {f.status === "APPROVED" && (
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => handleAction(f.id, "SUSPEND", "Suspended by admin review")}
                      className="px-3.5 py-1.5 rounded-lg bg-error-container text-error text-xs font-bold inline-flex items-center gap-1"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" /> Suspend
                    </button>
                  )}
                  {(f.status === "SUSPENDED" || f.status === "REJECTED") && (
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => handleAction(f.id, "REACTIVATE")}
                      className="px-3.5 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-bold"
                    >
                      Reactivate
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Uploaded Documents */}
            <div className="border-t border-outline-variant/20 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                Verification Documents ({f.documents.length})
              </p>
              {f.documents.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No uploaded verification attachments yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {f.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs"
                    >
                      <FileText className="w-3.5 h-3.5 text-primary" />
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        {doc.type}: {doc.title}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <span className="px-1.5 py-0.5 rounded bg-surface-container-lowest font-bold text-[10px]">
                        {doc.verificationStatus}
                      </span>
                      {canApprove && doc.verificationStatus === "PENDING" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyDoc(f.id, doc.id, "VERIFIED")}
                            className="text-secondary font-bold hover:underline"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyDoc(f.id, doc.id, "REJECTED")}
                            className="text-error font-bold hover:underline"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
