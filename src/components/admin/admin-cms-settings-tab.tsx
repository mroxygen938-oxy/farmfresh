"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Lock, Plus, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AdminCmsData {
  banners: { id: string; placement: string; badgeText: string | null; title: string; subtitle: string | null; isActive: boolean }[];
  faqs: { id: string; category: string; question: string; answer: string; isPublished: boolean }[];
  seasonalHarvests: { id: string; varietyName: string; seasonName: string; status: string; farmName: string }[];
}

export interface AdminStaffData {
  staffUsers: { id: string; name: string; email: string; role: string; status: string; staffRoleName: string | null }[];
  roles: {
    id: string;
    name: string;
    slug: string;
    tier: number;
    grantedPermissionIds: string[];
  }[];
  permissions: { id: string; key: string; name: string; module: string }[];
  auditLogs: { id: string; actorEmail: string | null; action: string; entityType: string; hash: string | null; createdAt: string }[];
}

export interface AdminSettingsData {
  commissionPercent: number;
  minPayoutAmount: number;
  taxEnabled: boolean;
  defaultTaxRatePercent: number;
  deliveryAreas: { id: string; zoneCode: string; name: string; baseFee: number; freeThreshold: number; isActive: boolean }[];
}

export function AdminCmsPanel({ initialCms }: { initialCms: AdminCmsData }) {
  const [banners, setBanners] = useState(initialCms.banners);
  const [faqs, setFaqs] = useState(initialCms.faqs);
  const [seasonal, setSeasonal] = useState(initialCms.seasonalHarvests);

  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [faqCat, setFaqCat] = useState("Delivery & Cold Chain");

  const toggleBanner = async (id: string, isActive: boolean) => {
    const res = await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "banner", id, data: { isActive: !isActive } }),
    });
    if (res.ok) {
      setBanners((prev) => prev.map((b) => (b.id === id ? { ...b, isActive: !isActive } : b)));
      toast.success("Banner updated");
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "faq", data: { category: faqCat, question: faqQ, answer: faqA } }),
    });
    const data = await res.json();
    if (res.ok) {
      setFaqs((prev) => [...prev, data.faq]);
      setFaqQ("");
      setFaqA("");
      toast.success("FAQ published");
    }
  };

  const updateSeasonalStatus = async (id: string, status: string) => {
    const res = await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "seasonal", id, data: { status } }),
    });
    if (res.ok) {
      setSeasonal((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
      toast.success("Seasonal crop status updated");
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
        <h3 className="font-headline-sm font-bold">Homepage & Promotional Banners</h3>
        {banners.map((b) => (
          <div key={b.id} className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between gap-3 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-secondary">{b.placement}</span>
              <p className="font-bold">{b.title}</p>
            </div>
            <button type="button" onClick={() => toggleBanner(b.id, b.isActive)} className="px-3 py-1 rounded-lg border font-bold">
              {b.isActive ? "Active" : "Hidden"}
            </button>
          </div>
        ))}
      </div>

      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
        <h3 className="font-headline-sm font-bold">Seasonal Harvest Calendar Controls</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {seasonal.map((s) => (
            <div key={s.id} className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold">{s.varietyName}</p>
                <p className="text-on-surface-variant">{s.farmName} • {s.seasonName}</p>
              </div>
              <select
                value={s.status}
                onChange={(e) => updateSeasonalStatus(s.id, e.target.value)}
                className="px-2 py-1 rounded bg-surface-container-lowest border text-xs font-semibold"
              >
                <option value="AVAILABLE_NOW">Available Now</option>
                <option value="IN_3_7_DAYS">Ready in 3-7 Days</option>
                <option value="PRE_ORDER_OPEN">Pre-Order Open</option>
                <option value="LATE_SEASON">Late Season</option>
                <option value="OFF_SEASON">Off Season</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold">FAQs Manager ({faqs.length})</h3>
        <form onSubmit={handleAddFaq} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input required value={faqCat} onChange={(e) => setFaqCat(e.target.value)} placeholder="Category" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
            <input required value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="Question" className="sm:col-span-2 px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          </div>
          <div className="flex gap-2">
            <input required value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="Detailed answer..." className="flex-1 px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add FAQ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AdminSettingsAndRbacPanel({
  initialSettings,
  initialStaff,
}: {
  initialSettings: AdminSettingsData;
  initialStaff: AdminStaffData;
}) {
  const [commRate, setCommRate] = useState(String(initialSettings.commissionPercent));
  const [minPayout, setMinPayout] = useState(String(initialSettings.minPayoutAmount));
  const [taxEnabled, setTaxEnabled] = useState(initialSettings.taxEnabled);
  const [taxRate, setTaxRate] = useState(String(initialSettings.defaultTaxRatePercent));
  const [roles, setRoles] = useState(initialStaff.roles);
  const [staffUsers, setStaffUsers] = useState(initialStaff.staffUsers);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPass, setNewPass] = useState("");
  const [newRoleId, setNewRoleId] = useState(initialStaff.roles[0]?.id || "");

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const [r1, r2] = await Promise.all([
      fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "commission_settings",
          group: "financial",
          value: { defaultCommissionPercent: Number(commRate), minPayoutAmount: Number(minPayout) },
        }),
      }),
      fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "tax_settings",
          group: "financial",
          value: { taxEnabled, defaultTaxRatePercent: Number(taxRate) },
        }),
      }),
    ]);
    if (r1.ok && r2.ok) toast.success("Marketplace fee & tax rules saved");
    else toast.error("Failed to save settings");
  };

  const handleTogglePerm = async (roleId: string, permissionId: string, currentlyGranted: boolean) => {
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TOGGLE_PERMISSION",
        roleId,
        permissionId,
        granted: !currentlyGranted,
      }),
    });
    if (res.ok) {
      setRoles((prev) =>
        prev.map((r) =>
          r.id === roleId
            ? {
                ...r,
                grantedPermissionIds: currentlyGranted
                  ? r.grantedPermissionIds.filter((x) => x !== permissionId)
                  : [...r.grantedPermissionIds, permissionId],
              }
            : r
        )
      );
      toast.success("RBAC permission matrix updated");
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        email: newEmail,
        password: newPass,
        role: "STAFF",
        staffRoleId: newRoleId,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStaffUsers((prev) => [
        ...prev,
        {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          status: data.user.status,
          staffRoleName: roles.find((r) => r.id === newRoleId)?.name || "Staff",
        },
      ]);
      setNewName("");
      setNewEmail("");
      setNewPass("");
      toast.success("Staff operator created");
    } else {
      toast.error(data.error || "Could not create staff user");
    }
  };

  return (
    <div className="space-y-6">
      {/* Platform Settings */}
      <form onSubmit={handleSaveSettings} className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold flex items-center gap-2">
          <Lock className="w-4 h-4 text-primary" /> Escrow Commission & Cold-Chain Financial Rules
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Default Commission (%)</label>
            <input type="number" step="0.5" value={commRate} onChange={(e) => setCommRate(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border" />
          </div>
          <div>
            <label className="block font-bold mb-1">Min Payout (BDT)</label>
            <input type="number" value={minPayout} onChange={(e) => setMinPayout(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border" />
          </div>
          <div>
            <label className="block font-bold mb-1">Tax Rate (%)</label>
            <input type="number" step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border" />
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={taxEnabled} onChange={(e) => setTaxEnabled(e.target.checked)} />
              Enable Order VAT/Tax
            </label>
          </div>
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Save Financial Settings
        </button>
      </form>

      {/* Staff Roster & Invite */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-4">
        <h3 className="font-headline-sm font-bold">Staff & Operators ({staffUsers.length})</h3>
        <form onSubmit={handleCreateStaff} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Staff Name" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <input required type="password" minLength={8} value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Password (8+)" className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs" />
          <select value={newRoleId} onChange={(e) => setNewRoleId(e.target.value)} className="px-3 py-2 rounded-lg bg-surface-container-low border text-xs">
            {roles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <button type="submit" className="px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold">Add Staff</button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {staffUsers.map((st) => (
            <div key={st.id} className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-outline-variant/20">
              <div>
                <p className="font-bold">{st.name} ({st.role})</p>
                <p className="text-on-surface-variant">{st.email}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-bold">
                {st.staffRoleName || st.role}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* RBAC Permissions Matrix */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 overflow-x-auto">
        <div className="p-4 border-b border-outline-variant/20 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <h3 className="font-headline-sm font-bold text-sm">Granular StaffRole Permissions Matrix</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-container-low font-bold">
            <tr>
              <th className="p-3">Permission Capability</th>
              {roles.map((r) => (
                <th key={r.id} className="p-3 text-center">{r.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {initialStaff.permissions.map((perm) => (
              <tr key={perm.id}>
                <td className="p-3">
                  <p className="font-bold">{perm.name}</p>
                  <p className="text-[11px] text-on-surface-variant">{perm.key}</p>
                </td>
                {roles.map((role) => {
                  const granted = role.grantedPermissionIds.includes(perm.id);
                  return (
                    <td key={role.id} className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleTogglePerm(role.id, perm.id, granted)}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors",
                          granted ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"
                        )}
                      >
                        {granted ? "Granted" : "Denied"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* SHA-256 Audit Logs */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/30 space-y-3">
        <h3 className="font-headline-sm font-bold">Tamper-Evident SHA-256 Audit Ledger</h3>
        <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
          {initialStaff.auditLogs.map((log) => (
            <div key={log.id} className="p-2.5 rounded-xl bg-surface-container-low flex flex-wrap items-center justify-between gap-2 border border-outline-variant/20">
              <div>
                <span className="font-bold text-primary">{log.action}</span> on{" "}
                <span className="font-semibold">{log.entityType}</span> by {log.actorEmail || "system"}
              </div>
              <div className="text-[11px] text-on-surface-variant font-mono">
                {log.hash ? `${log.hash.slice(0, 14)}…` : "—"} • {new Date(log.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
