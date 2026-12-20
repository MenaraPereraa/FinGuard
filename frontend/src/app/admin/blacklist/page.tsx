'use client';

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Plus, Search, Trash2, X } from "lucide-react";
import { showToast } from "nextjs-toast-notify";
import Navigation from "@/components/Navigation";
import AdminHeaderActions from "@/components/AdminHeaderActions";
import { useTheme } from "@/context/ThemeContext";

interface BlacklistEntry {
  id: number;
  entity_type: "CARD" | "MERCHANT" | "IP_ADDRESS";
  entity_value: string;
  reason: string;
  added_by: string;
  created_at: string;
}

const ITEMS_PER_PAGE = 8;

export default function AdminBlacklistPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { isDarkMode, setIsDarkMode } = useTheme();
  const [entries, setEntries] = useState<BlacklistEntry[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ entity_type: "CARD" as BlacklistEntry["entity_type"], entity_value: "", reason: "" });

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") { router.replace("/auth/signin"); return; }
    if (session?.user?.role !== "ADMIN") router.replace("/dashboard");
  }, [router, session?.user?.role, status]);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/blacklist", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setEntries(Array.isArray(data) ? data : []);
    } catch {
      showToast.error("Failed to load blacklist");
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role !== "ADMIN") return;
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, session?.user?.role, status]);

  if (status === "loading" || status === "unauthenticated") return null;
  if (session?.user?.role !== "ADMIN") return null;

  const filtered = entries.filter(entry =>
    `${entry.entity_type} ${entry.entity_value} ${entry.reason} ${entry.added_by}`.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = form.entity_value.trim();
    if (form.entity_type === "CARD" && !/^\d{4}$/.test(value)) {
      showToast.error("Card values must contain exactly four digits.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity_type: form.entity_type,
          entity_value: value,
          reason: form.reason.trim(),
          added_by: session?.user?.name || session?.user?.email || "admin",
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      setOpen(false);
      setForm({ entity_type: "CARD", entity_value: "", reason: "" });
      await load();
      showToast.success("Entity added to blacklist.");
    } catch (error) {
      showToast.error(error instanceof Error ? error.message : "Could not add blacklist entry");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (entry: BlacklistEntry) => {
    if (!confirm(`Remove ${entry.entity_value} from the blacklist?`)) return;
    try {
      const response = await fetch(`/api/admin/blacklist/${entry.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      await load();
      showToast.success("Blacklist entry removed.");
    } catch {
      showToast.error("Could not remove blacklist entry");
    }
  };

  const panel = `rounded-2xl border shadow-sm overflow-hidden ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`;
  const input = `mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`;
  const typeLabel = (type: BlacklistEntry["entity_type"]) => type === "CARD" ? "Card" : type === "MERCHANT" ? "Merchant" : "IP Address";

  return (
    <div className={`flex h-screen ${isDarkMode ? "bg-[#0b1120] text-gray-100" : "bg-[#F8FAFC] text-gray-900"}`}>
      <aside className="hidden md:flex"><Navigation role="ADMIN" isDarkMode={isDarkMode} /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`h-16 border-b px-8 flex items-center justify-between ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          <div><h1 className="text-base font-semibold">Blacklist Management</h1><p className="text-sm text-gray-400">Permanently block compromised entities</p></div>
          <AdminHeaderActions isDarkMode={isDarkMode} setIsDarkMode={setIsDarkMode} />
        </header>
        <main className="flex-1 overflow-y-auto p-8">
          <section className={panel}>
            <div className={`p-5 border-b flex items-center justify-between gap-4 ${isDarkMode ? "border-gray-800" : "border-gray-100"}`}>
              <div className="relative max-w-sm flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search blocked entities" className={`w-full pl-9 pr-3 py-2 rounded-xl border text-sm ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`} />
              </div>
              <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700"><Plus className="w-4 h-4" />Add to Blacklist</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className={isDarkMode ? "text-xs text-gray-400" : "text-xs text-gray-500"}><tr>{["Type", "Blocked Value", "Reason", "Added By", "Date Added", "Remove"].map(h => <th key={h} className="px-5 py-4 text-left text-xs">{h}</th>)}</tr></thead>
                <tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>
                  {paginated.map(entry => (
                    <tr key={entry.id}>
                      <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${entry.entity_type === "CARD" ? "bg-blue-100 text-blue-700" : entry.entity_type === "MERCHANT" ? "bg-amber-100 text-amber-700" : "bg-purple-100 text-purple-700"}`}>{typeLabel(entry.entity_type)}</span></td>
                      <td className="px-5 py-4 font-mono font-bold">{entry.entity_value}</td>
                      <td className="px-5 py-4 max-w-xs text-gray-400">{entry.reason || "—"}</td>
                      <td className="px-5 py-4 text-gray-400">{entry.added_by}</td>
                      <td className="px-5 py-4 text-gray-400">{new Date(entry.created_at).toLocaleString()}</td>
                      <td className="px-5 py-4"><button onClick={() => void remove(entry)} aria-label={`Remove ${entry.entity_value}`} className="rounded-lg border border-red-500/30 p-2 text-red-500 hover:bg-red-500/10"><Trash2 className="w-3.5 h-3.5" /></button></td>
                    </tr>
                  ))}
                  {paginated.length === 0 && <tr><td colSpan={6} className="py-12 text-center text-gray-400">No blacklisted entities found.</td></tr>}
                </tbody>
              </table>
            </div>
            {filtered.length > ITEMS_PER_PAGE && (
              <div className={`flex items-center justify-between border-t px-5 py-4 text-sm ${isDarkMode ? "border-gray-800 text-gray-400" : "border-gray-100 text-gray-500"}`}>
                <span>Showing {(page - 1) * ITEMS_PER_PAGE + 1}–{Math.min(page * ITEMS_PER_PAGE, filtered.length)} of {filtered.length} • Page {page} of {totalPages}</span>
                <div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="rounded-lg border px-3 py-2.5 disabled:opacity-40">← Prev</button><button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="rounded-lg border px-3 py-2.5 disabled:opacity-40">Next →</button></div>
              </div>
            )}
          </section>
        </main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={submit} className={`w-full max-w-lg rounded-2xl border p-6 ${isDarkMode ? "bg-[#1e293b] border-gray-700" : "bg-white border-gray-200"}`}>
            <div className="flex justify-between mb-5"><h2 className="font-semibold">Add to Blacklist</h2><button type="button" onClick={() => setOpen(false)}><X className="w-5 h-5" /></button></div>
            <div className="space-y-4">
              <label className="block text-sm">Entity Type<select value={form.entity_type} onChange={e => setForm({ ...form, entity_type: e.target.value as BlacklistEntry["entity_type"], entity_value: "" })} className={input}><option value="CARD">Card Last 4 Digits</option><option value="MERCHANT">Merchant Name</option><option value="IP_ADDRESS">IP Address</option></select></label>
              <label className="block text-sm">{form.entity_type === "CARD" ? "Card Last 4 Digits" : form.entity_type === "MERCHANT" ? "Merchant Name" : "IP Address"}<input required value={form.entity_value} onChange={e => setForm({ ...form, entity_value: form.entity_type === "CARD" ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value })} placeholder={form.entity_type === "CARD" ? "e.g. 4242" : form.entity_type === "MERCHANT" ? "e.g. Suspicious Merchant" : "e.g. 203.0.113.10"} className={input} /></label>
              <label className="block text-sm">Reason<input required value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Document why this entity is blocked" className={input} /></label>
            </div>
            <div className="mt-6 flex justify-end"><button disabled={saving} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Adding…" : "Add to Blacklist"}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
