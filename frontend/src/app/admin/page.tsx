"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Moon, Save, Sun, Trash2, X } from "lucide-react";
import { showToast } from "nextjs-toast-notify";
import Navigation from "@/components/Navigation";

interface AdminUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: "ADMIN" | "ANALYST";
  created_at: string;
}

interface RiskRule {
  id: number;
  name: string;
  description: string;
  condition_type: "AMOUNT_GT" | "AMOUNT_GTE" | "CATEGORY" | "LOCATION" | "IP_ADDRESS";
  threshold: number;
  match_value: string;
  score: number;
  enabled: boolean;
}

const blankRule = {
  name: "",
  description: "",
  condition_type: "AMOUNT_GT" as RiskRule["condition_type"],
  threshold: "50000",
  match_value: "",
  score: "50",
  enabled: true,
};

export default function AdminPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [rules, setRules] = useState<RiskRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blankRule);
  const [editingId, setEditingId] = useState<number | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/auth/signin");
    if (status === "authenticated" && session.user.role !== "ADMIN") router.replace("/dashboard");
  }, [router, session, status]);

  const loadAdminData = useCallback(async () => {
    try {
      const [usersResponse, rulesResponse] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/risk-rules", { cache: "no-store" }),
      ]);
      if (!usersResponse.ok || !rulesResponse.ok) {
        throw new Error("Unable to load admin data.");
      }
      const [userData, ruleData]: [unknown, unknown] = await Promise.all([usersResponse.json(), rulesResponse.json()]);
      setUsers(Array.isArray(userData) ? userData as AdminUser[] : []);
      setRules(Array.isArray(ruleData) ? ruleData as RiskRule[] : []);
    } catch (error) {
      console.error("admin data load failed:", error);
      showToast.error("Failed to load administrator data.", { duration: 3000, position: "top-right" });
      setUsers([]);
      setRules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || session.user.role !== "ADMIN") return;
    const timer = window.setTimeout(() => { void loadAdminData(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAdminData, session, status]);

  const submitRule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(editingId ? `/api/admin/risk-rules/${editingId}` : "/api/admin/risk-rules", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          threshold: Number(form.threshold),
          score: Number(form.score),
          match_value: form.match_value.trim(),
        }),
      });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Could not save this rule.");
      }
      showToast.success(editingId ? "Risk rule updated." : "Risk rule created.", { duration: 3000, position: "top-right" });
      setForm(blankRule);
      setEditingId(null);
      await loadAdminData();
    } catch (error) {
      showToast.error(error instanceof Error ? error.message : "Could not save this rule.", { duration: 4000, position: "top-right" });
    } finally {
      setSaving(false);
    }
  };

  const editRule = (rule: RiskRule) => {
    setEditingId(rule.id);
    setForm({
      name: rule.name,
      description: rule.description,
      condition_type: rule.condition_type,
      threshold: String(rule.threshold),
      match_value: rule.match_value,
      score: String(rule.score),
      enabled: rule.enabled,
    });
  };

  const deleteRule = async (id: number) => {
    if (!window.confirm("Delete this risk rule?")) return;
    try {
      const response = await fetch(`/api/admin/risk-rules/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete this risk rule.");
      showToast.success("Risk rule deleted.", { duration: 3000, position: "top-right" });
      if (editingId === id) {
        setEditingId(null);
        setForm(blankRule);
      }
      await loadAdminData();
    } catch (error) {
      showToast.error(error instanceof Error ? error.message : "Could not delete this risk rule.", { duration: 3000, position: "top-right" });
    }
  };

  const panel = `rounded-2xl border shadow-sm ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`;
  const input = `mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-blue-500 ${isDarkMode ? "bg-[#0f172a] border-gray-700 text-gray-100" : "bg-gray-50 border-gray-200 text-gray-900"}`;

  if (status === "loading" || status === "unauthenticated" || session?.user.role !== "ADMIN") {
    return <div className={`flex min-h-screen items-center justify-center text-sm ${isDarkMode ? "bg-[#0b1120] text-gray-300" : "bg-[#F8FAFC] text-gray-600"}`}>Loading administrator access…</div>;
  }

  return (
    <div className={`flex h-screen font-sans transition-colors duration-300 ${isDarkMode ? "bg-[#0b1120] text-gray-100" : "bg-[#F8FAFC] text-gray-900"}`}>
      <aside className="hidden md:flex"><Navigation role="ADMIN" isDarkMode={isDarkMode} /></aside>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className={`flex h-16 items-center justify-between border-b px-5 sm:px-8 ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          <div>
            <h1 className="text-sm font-semibold">Admin Panel</h1>
            <p className="text-xs text-gray-400">Manage registered users and fraud risk rules.</p>
          </div>
          <button onClick={() => setIsDarkMode(value => !value)} aria-label="Toggle theme" className={`flex h-9 w-9 items-center justify-center rounded-full border ${isDarkMode ? "bg-gray-800 border-gray-700 text-amber-400" : "bg-gray-50 border-gray-100 text-gray-600"}`}>
            {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-8">
          <section className={`${panel} overflow-hidden`}>
            <div className={`border-b px-5 py-4 ${isDarkMode ? "border-gray-800" : "border-gray-100"}`}>
              <h2 className="text-sm font-semibold">Registered Users</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className={`${isDarkMode ? "bg-[#0f172a] text-gray-400" : "bg-gray-50 text-gray-500"}`}>
                  <tr>{["Name", "Email", "Role", "Joined"].map(label => <th key={label} className="px-5 py-3 font-semibold uppercase tracking-wide">{label}</th>)}</tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>
                  {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-400">Loading users…</td></tr>
                    : users.length === 0 ? <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-400">No registered users.</td></tr>
                    : users.map(user => (
                      <tr key={user.id}>
                        <td className="px-5 py-3.5 font-medium">{`${user.first_name} ${user.last_name}`.trim() || "—"}</td>
                        <td className="px-5 py-3.5 text-gray-400">{user.email}</td>
                        <td className="px-5 py-3.5"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${user.role === "ADMIN" ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}>{user.role}</span></td>
                        <td className="px-5 py-3.5 text-gray-400">{new Date(user.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${panel} p-5 sm:p-6`}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Fraud Risk Rules</h2>
                <p className="mt-1 text-xs text-gray-400">Enabled rules contribute to transaction risk scores.</p>
              </div>
            </div>
            <form onSubmit={submitRule} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-medium">Rule name<input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={input} /></label>
              <label className="text-xs font-medium">Condition<select value={form.condition_type} onChange={event => setForm({ ...form, condition_type: event.target.value as RiskRule["condition_type"] })} className={input}>
                <option value="AMOUNT_GT">Amount greater than</option><option value="AMOUNT_GTE">Amount at least</option><option value="CATEGORY">Category matches</option><option value="LOCATION">Location matches</option>
              </select></label>
              {form.condition_type === "AMOUNT_GT" || form.condition_type === "AMOUNT_GTE" ? (
                <label className="text-xs font-medium">Amount threshold<input required type="number" min="0" step="0.01" value={form.threshold} onChange={event => setForm({ ...form, threshold: event.target.value })} className={input} /></label>
              ) : (
                <label className="text-xs font-medium">Match value<input required value={form.match_value} onChange={event => setForm({ ...form, match_value: event.target.value })} placeholder={form.condition_type === "CATEGORY" ? "e.g. Crypto" : "e.g. Moscow, RU"} className={input} /></label>
              )}
              <label className="text-xs font-medium">Risk score (0–100)<input required type="number" min="0" max="100" value={form.score} onChange={event => setForm({ ...form, score: event.target.value })} className={input} /></label>
              <label className="text-xs font-medium sm:col-span-2">Description<input value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} className={input} /></label>
              <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium"><input type="checkbox" checked={form.enabled} onChange={event => setForm({ ...form, enabled: event.target.checked })} className="accent-blue-600" /> Enabled</label>
              <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
                <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? "Saving…" : editingId ? "Save Changes" : "Add Rule"}</button>
                {editingId !== null && <button type="button" onClick={() => { setEditingId(null); setForm(blankRule); }} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${isDarkMode ? "border-gray-700 hover:bg-gray-800" : "border-gray-200 hover:bg-gray-50"}`}><X className="h-4 w-4" />Cancel Edit</button>}
              </div>
            </form>

            <div className={`mt-6 overflow-x-auto border-t pt-4 ${isDarkMode ? "border-gray-800" : "border-gray-100"}`}>
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className={isDarkMode ? "text-gray-400" : "text-gray-500"}>
                  <tr>{["Rule", "Condition", "Risk", "Status", "Actions"].map(label => <th key={label} className="px-3 py-3 font-semibold uppercase tracking-wide">{label}</th>)}</tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>
                  {loading ? <tr><td colSpan={5} className="px-3 py-8 text-center text-gray-400">Loading rules…</td></tr>
                    : rules.length === 0 ? <tr><td colSpan={5} className="px-3 py-8 text-center text-gray-400">No risk rules configured.</td></tr>
                    : rules.map(rule => (
                      <tr key={rule.id}>
                        <td className="px-3 py-3"><p className="font-semibold">{rule.name}</p><p className="mt-0.5 text-gray-400">{rule.description}</p></td>
                        <td className="px-3 py-3 text-gray-400">{rule.condition_type.startsWith("AMOUNT") ? `${rule.condition_type === "AMOUNT_GT" ? ">" : "≥"} ${rule.threshold.toLocaleString()} LKR` : `${rule.condition_type}: ${rule.match_value}`}</td>
                        <td className="px-3 py-3 font-bold">{rule.score}</td>
                        <td className="px-3 py-3"><span className={rule.enabled ? "text-emerald-500" : "text-gray-400"}>{rule.enabled ? "Enabled" : "Disabled"}</span></td>
                        <td className="px-3 py-3"><div className="flex gap-2"><button onClick={() => editRule(rule)} className="rounded-lg border border-blue-500/30 px-2.5 py-1.5 font-semibold text-blue-500 hover:bg-blue-500/10">Edit</button><button onClick={() => void deleteRule(rule.id)} aria-label={`Delete ${rule.name}`} className="rounded-lg border border-red-500/30 p-1.5 text-red-500 hover:bg-red-500/10"><Trash2 className="h-3.5 w-3.5" /></button></div></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
