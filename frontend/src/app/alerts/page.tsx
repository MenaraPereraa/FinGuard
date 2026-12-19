'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Moon, Sun, User as UserIcon, LogOut, CheckCircle, XCircle, X } from "lucide-react";
import Navigation from "@/components/Navigation";
import { showToast } from "nextjs-toast-notify";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Alert {
  id: number;
  reference: string;
  merchant: string;
  category: string;
  amount: number;
  currency: string;
  risk_score: number;
  location: string;
  card_last4: string;
  ip_address: string;
  risk_factors: string[];
  created_at: string;
  reviewed_by: string | null;
  review_note: string | null;
}

interface Resolved {
  id: number;
  reference: string;
  merchant: string;
  amount: number;
  action: string;
  note: string;
  time: string;
}

// ─── Risk bar ─────────────────────────────────────────────────────────────────
function RiskBar({ score }: { score: number }) {
  const bg = score >= 80 ? "bg-red-500" : score >= 60 ? "bg-orange-500" : score >= 35 ? "bg-amber-400" : "bg-emerald-500";
  const text = score >= 80 ? "text-red-600" : score >= 60 ? "text-orange-500" : score >= 35 ? "text-amber-500" : "text-emerald-600";
  return (
    <div className="flex items-center gap-2 mt-1.5">
      <div className="flex-1 h-1.5 rounded-full bg-gray-200 overflow-hidden">
        <div className={`h-full rounded-full ${bg}`} style={{ width: `${score}%` }} />
      </div>
      <span className={`text-xs font-bold tabular-nums w-6 text-right ${text}`}>{score}</span>
    </div>
  );
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AlertsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Alert | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resolved, setResolved] = useState<Resolved[]>([]);
  const [tab, setTab] = useState<"pending" | "resolved">("pending");
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const role = (session?.user?.role || "ANALYST") as "ANALYST" | "ADMIN";
  const fullName = session?.user?.name || "Analyst";
  const email = session?.user?.email || "";
  const parts = fullName.trim().split(" ");
  const initials = ((parts[0]?.charAt(0) || "") + (parts[1]?.charAt(0) || "")).toUpperCase() || "A";

  useEffect(() => { if (status === "unauthenticated") router.replace("/auth/signin"); }, [router, status]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setProfileOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      if (!res.ok) throw new Error(`Alert request failed (${res.status})`);
      const data: unknown = await res.json();
      setAlerts(Array.isArray(data) ? data as Alert[] : []);
    } catch (e) {
      console.error(e);
      setAlerts([]);
      showToast.error("Failed to load flagged transactions.", { duration: 3000, position: "top-right" });
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    const timer = window.setTimeout(() => { void loadAlerts(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAlerts, status]);

  const handleReview = async (action: "APPROVED" | "BLOCKED") => {
    if (!selected) return;
    if (!note.trim()) {
      showToast.error("Please add a review note before submitting.", { duration: 3000, position: "top-right" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/transactions/${selected.id}/review`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note, reviewed_by: email || "analyst" }),
      });
      if (!res.ok) throw new Error();
      setResolved(prev => [...prev, { id: selected.id, reference: selected.reference, merchant: selected.merchant, amount: selected.amount, action, note, time: new Date().toISOString() }]);
      setAlerts(prev => prev.filter(a => a.id !== selected.id));
      setSelected(null);
      setNote("");
      const msg = action === "APPROVED" ? "Transaction approved and cleared." : "Transaction blocked successfully.";
      showToast.success(msg, { duration: 3000, position: "top-right" });
    } catch {
      showToast.error("Failed to submit review.", { duration: 3000, position: "top-right" });
    } finally { setSubmitting(false); }
  };

  const card = `rounded-2xl border shadow-sm ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`;

  return (
    <div className={`flex h-screen font-sans transition-colors duration-300 ${isDarkMode ? "bg-[#0b1120] text-gray-100" : "bg-[#F8FAFC] text-gray-900"}`}>
      <aside className="hidden md:flex"><Navigation role={role} isDarkMode={isDarkMode} /></aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className={`h-16 border-b flex items-center justify-between px-8 z-20 transition-colors ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold">Fraud Alerts Queue</h1>
            {alerts.length > 0 && (
              <span className="px-2.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[10px] font-semibold">
                {alerts.length} Pending
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setIsDarkMode(d => !d)} className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${isDarkMode ? "bg-gray-800 border-gray-700 text-amber-400" : "bg-gray-50 border-gray-100 text-gray-600"}`}>
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="relative" ref={dropdownRef}>
              <button onClick={() => setProfileOpen(o => !o)} className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-xs hover:bg-blue-700 transition">
                {initials}
              </button>
              {profileOpen && (
                <div className={`absolute right-0 mt-2 w-48 rounded-xl shadow-lg border py-1 z-50 ${isDarkMode ? "bg-[#1e293b] border-gray-700 text-gray-200" : "bg-white border-gray-100 text-gray-800"}`}>
                  <div className={`px-4 py-2 border-b ${isDarkMode ? "border-gray-700" : "border-gray-100"}`}>
                    <p className="text-xs font-semibold">{fullName}</p>
                    <p className="text-[11px] text-gray-400 truncate">{email}</p>
                  </div>
                  <Link href="/profile" onClick={() => setProfileOpen(false)} className={`flex items-center gap-2.5 px-4 py-2 text-sm transition ${isDarkMode ? "hover:bg-gray-800 text-gray-300" : "hover:bg-gray-50 text-gray-700"}`}><UserIcon className="w-4 h-4 text-blue-500" /> Profile</Link>
                  <button onClick={() => signOut({ callbackUrl: "/auth/signin" })} className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-500 transition ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-50"}`}><LogOut className="w-4 h-4" /> Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Tabs */}
        <div className={`border-b px-8 flex gap-6 ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          {(["pending", "resolved"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`py-3 text-xs font-semibold border-b-2 capitalize transition-colors ${tab === t ? "border-blue-500 text-blue-500" : "border-transparent text-gray-400 hover:text-gray-600"}`}>
              {t} {t === "pending" ? `(${alerts.length})` : `(${resolved.length})`}
            </button>
          ))}
        </div>

        {tab === "pending" ? (
          <main className={`flex-1 overflow-hidden grid ${selected ? "grid-cols-[400px_1fr]" : "grid-cols-1"} lg:grid-cols-[400px_1fr]`}>
            {/* Queue */}
            <div className={`flex flex-col overflow-hidden border-r ${isDarkMode ? "border-gray-800 bg-[#0f172a]" : "border-gray-200 bg-white"}`}>
              <div className="flex-1 overflow-y-auto divide-y">
                {loading ? (
                  <div className="py-16 text-center text-sm text-gray-400">Loading…</div>
                ) : alerts.length === 0 ? (
                  <div className="py-16 text-center text-sm text-gray-400">
                    <p className="font-semibold">Queue is clear</p>
                    <p className="text-xs mt-1">All alerts have been reviewed.</p>
                  </div>
                ) : alerts.map(alert => (
                  <div key={alert.id} onClick={() => { setSelected(alert); setNote(""); }}
                    className={`p-5 cursor-pointer transition-colors border-l-4 ${
                      selected?.id === alert.id
                        ? (isDarkMode ? "bg-blue-500/10 border-l-blue-500" : "bg-blue-50 border-l-blue-500")
                        : (isDarkMode ? "border-l-transparent hover:bg-gray-800/40" : "border-l-transparent hover:bg-gray-50")
                    } ${isDarkMode ? "divide-gray-800" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold text-blue-500 font-mono">{alert.reference}</p>
                        <p className={`text-sm font-semibold mt-0.5 truncate ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{alert.merchant}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{alert.category} · {alert.location}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`text-xs font-bold tabular-nums ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                          {alert.currency} {alert.amount.toLocaleString()}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{fmt(alert.created_at)}</p>
                      </div>
                    </div>
                    <div className="mt-2">
                      <RiskBar score={alert.risk_score} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Inspection Panel */}
            <div className={`flex-1 overflow-y-auto ${isDarkMode ? "bg-[#0b1120]" : "bg-[#F8FAFC]"}`}>
              {selected ? (
                <div className="p-8 max-w-xl">
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <p className={`text-xs font-medium ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>Reviewing</p>
                      <h2 className={`text-base font-bold mt-0.5 ${isDarkMode ? "text-white" : "text-gray-900"}`}>{selected.merchant}</h2>
                      <p className="text-xs text-blue-500 font-mono font-bold">{selected.reference}</p>
                    </div>
                    <button onClick={() => { setSelected(null); setNote(""); }} className={`p-1.5 rounded-lg transition ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-200"}`}>
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Amount + Risk */}
                  <div className={`${card} p-5 mb-5`}>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-xs text-gray-400 mb-1">Transaction Amount</p>
                        <p className={`text-2xl font-black tabular-nums ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                          {selected.currency} {selected.amount.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-400 mb-1">Risk Score</p>
                        <p className={`text-2xl font-black tabular-nums ${selected.risk_score >= 80 ? "text-red-600" : selected.risk_score >= 60 ? "text-orange-500" : "text-amber-500"}`}>
                          {selected.risk_score}<span className="text-sm font-medium text-gray-400">/100</span>
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-gray-400">
                      <p>Card: •••• {selected.card_last4}</p>
                      <p>IP: {selected.ip_address}</p>
                      <p>Location: {selected.location}</p>
                      <p>{fmt(selected.created_at)}</p>
                    </div>
                  </div>

                  {/* Risk Factors */}
                  {selected.risk_factors.length > 0 && (
                    <div className={`${card} p-5 mb-5`}>
                      <p className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>Risk Factors</p>
                      <ul className="space-y-2">
                        {selected.risk_factors.map((rf, i) => (
                          <li key={i} className={`px-3 py-2 rounded-lg border text-xs font-medium text-red-600 ${isDarkMode ? "bg-red-500/10 border-red-500/20" : "bg-red-50 border-red-100"}`}>
                            {rf}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Review Note */}
                  <div className={`${card} p-5 mb-5`}>
                    <label className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>
                      Review Note <span className="text-red-500 normal-case tracking-normal font-medium">(required)</span>
                    </label>
                    <textarea
                      value={note}
                      onChange={e => setNote(e.target.value)}
                      placeholder="Document your decision rationale…"
                      rows={4}
                      className={`w-full px-3 py-2.5 border rounded-xl text-sm outline-none resize-none transition ${isDarkMode ? "bg-[#0f172a] border-gray-700 text-gray-200 placeholder-gray-600" : "bg-gray-50 border-gray-200 text-gray-800 placeholder-gray-400"}`}
                    />
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => handleReview("APPROVED")} disabled={submitting}
                      className="py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition">
                      <CheckCircle className="w-4 h-4" />
                      {submitting ? "Saving…" : "Approve"}
                    </button>
                    <button onClick={() => handleReview("BLOCKED")} disabled={submitting}
                      className="py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition">
                      <XCircle className="w-4 h-4" />
                      {submitting ? "Saving…" : "Block"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center px-12 text-gray-400">
                  <p className={`text-sm font-semibold ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>Select an alert to review</p>
                  <p className="text-xs mt-1.5 max-w-xs">Choose a flagged transaction from the queue on the left to inspect its risk details and take action.</p>
                </div>
              )}
            </div>
          </main>
        ) : (
          /* Resolved Tab */
          <main className="flex-1 overflow-y-auto p-8">
            <div className={`rounded-2xl border shadow-sm overflow-hidden ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`}>
              <div className={`px-6 py-4 border-b ${isDarkMode ? "border-gray-800" : "border-gray-100"}`}>
                <h3 className={`text-sm font-semibold ${isDarkMode ? "text-white" : "text-gray-800"}`}>Resolved This Session</h3>
              </div>
              {resolved.length === 0 ? (
                <div className="py-16 text-center text-sm text-gray-400">No resolved alerts this session.</div>
              ) : (
                <table className="w-full text-xs">
                  <thead className={`${isDarkMode ? "bg-[#0f172a] text-gray-400 border-gray-800" : "bg-gray-50 text-gray-400 border-gray-100"} border-b`}>
                    <tr>
                      {["Reference", "Merchant", "Amount", "Decision", "Time", "Note"].map(h => (
                        <th key={h} className="px-5 py-3 text-left font-semibold uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>
                    {resolved.map(r => (
                      <tr key={r.id} className={isDarkMode ? "hover:bg-gray-800/30" : "hover:bg-gray-50"}>
                        <td className="px-5 py-3.5 font-bold text-blue-500 font-mono">{r.reference}</td>
                        <td className={`px-5 py-3.5 font-medium ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{r.merchant}</td>
                        <td className="px-5 py-3.5 tabular-nums font-semibold">${r.amount.toLocaleString()}</td>
                        <td className="px-5 py-3.5">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${r.action === "APPROVED" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{r.action}</span>
                        </td>
                        <td className="px-5 py-3.5 text-gray-400">{fmt(r.time)}</td>
                        <td className={`px-5 py-3.5 max-w-xs truncate italic ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{r.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}