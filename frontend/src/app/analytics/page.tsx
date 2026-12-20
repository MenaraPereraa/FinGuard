'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Moon, Sun, User as UserIcon, LogOut } from "lucide-react";
import Navigation from "@/components/Navigation";
import { useTheme } from "@/context/ThemeContext";
import { getInitials } from "@/lib/user";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  Tooltip, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Legend
} from "recharts";
import type { TooltipContentProps } from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface AnalyticsData {
  kpi: {
    total_transactions: number;
    flagged_count: number;
    blocked_count: number;
    approved_count: number;
    fraud_rate: number;
    avg_risk_score: number;
  };
  trend: { date: string; total: number; flagged: number; blocked: number }[];
  risk_distribution: { name: string; value: number; color: string }[];
  top_merchants: { merchant: string; flagged: number; blocked: number; peak_risk: number }[];
  category_risk: { category: string; avg_risk: number; tx_count: number }[];
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
function ChartTip({ active, payload, label, isDarkMode }: Pick<TooltipContentProps, "active" | "payload" | "label"> & { isDarkMode: boolean }) {
  if (!active || payload.length === 0) return null;
  return (
    <div className={`px-3 py-2 rounded-xl border shadow text-sm ${isDarkMode ? "bg-[#1e293b] border-gray-700 text-gray-200" : "bg-white border-gray-200 text-gray-800"}`}>
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-medium">{p.name}: {p.value}</p>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { isDarkMode, setIsDarkMode } = useTheme();
  const [range, setRange] = useState("7d");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const role = (session?.user?.role || "ANALYST") as "ANALYST" | "ADMIN";
  const fullName = session?.user?.name || "Analyst";
  const email = session?.user?.email || "";
  const initials = getInitials(session?.user?.first_name, session?.user?.last_name, session?.user?.name, session?.user?.email);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.replace("/auth/signin");
      return;
    }
    if (session?.user?.role === "ADMIN") router.replace("/admin");
  }, [router, session?.user?.role, status]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setProfileOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/analytics?range=${range}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Analytics request failed (${res.status})`);
      const response: Partial<AnalyticsData> = await res.json();
      const kpi = response.kpi ?? {
        total_transactions: 0,
        flagged_count: 0,
        blocked_count: 0,
        approved_count: 0,
        fraud_rate: 0,
        avg_risk_score: 0,
      };
      setData({
        kpi: {
          total_transactions: Number(kpi.total_transactions ?? 0),
          flagged_count: Number(kpi.flagged_count ?? 0),
          blocked_count: Number(kpi.blocked_count ?? 0),
          approved_count: Number(kpi.approved_count ?? 0),
          fraud_rate: Number(kpi.fraud_rate ?? 0),
          avg_risk_score: Number(kpi.avg_risk_score ?? 0),
        },
        trend: Array.isArray(response.trend) ? response.trend : [],
        risk_distribution: Array.isArray(response.risk_distribution) ? response.risk_distribution : [
          { name: "Low Risk", value: 0, color: "#10b981" },
          { name: "Medium Risk", value: 0, color: "#f59e0b" },
          { name: "High Risk", value: 0, color: "#ef4444" },
        ],
        top_merchants: Array.isArray(response.top_merchants) ? response.top_merchants : [],
        category_risk: Array.isArray(response.category_risk) ? response.category_risk : [],
      });
    } catch (e) {
      console.error(e);
      setData(null);
      setLoadError(true);
    }
    finally { setLoading(false); }
  }, [range]);

  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role === "ADMIN") return;
    const timer = window.setTimeout(() => { void loadData(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData, session?.user?.role, status]);

  const card = `rounded-2xl border shadow-sm p-6 ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`;
  const axis = { tick: { fontSize: 11, fill: isDarkMode ? "#6b7280" : "#9ca3af" }, axisLine: { stroke: isDarkMode ? "#374151" : "#e5e7eb" } };
  const grid = isDarkMode ? "#1f2937" : "#f3f4f6";

  const kpi = data?.kpi;

  if (status === "loading" || status === "unauthenticated") return null;
  if (session?.user?.role === "ADMIN") return null;

  return (
    <div className={`flex h-screen font-sans transition-colors duration-300 ${isDarkMode ? "bg-[#0b1120] text-gray-100" : "bg-[#F8FAFC] text-gray-900"}`}>
      <aside className="hidden md:flex"><Navigation role={role} isDarkMode={isDarkMode} /></aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className={`h-16 border-b flex items-center justify-between px-8 z-20 transition-colors ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          <h1 className="text-base font-semibold">Fraud Analytics</h1>
          <div className="flex items-center gap-3">
            {/* Range selector */}
            <div className={`flex gap-1 p-1 rounded-xl border text-sm ${isDarkMode ? "bg-[#1e293b] border-gray-700" : "bg-gray-100 border-gray-200"}`}>
              {["7d", "30d", "90d"].map(r => (
                <button key={r} onClick={() => setRange(r)}
                  className={`px-3 py-1 rounded-lg font-semibold transition ${range === r ? (isDarkMode ? "bg-[#0f172a] text-white shadow" : "bg-white text-gray-800 shadow-sm") : "text-gray-400 hover:text-gray-600"}`}>
                  {r}
                </button>
              ))}
            </div>
            <button onClick={() => setIsDarkMode(d => !d)} className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${isDarkMode ? "bg-gray-800 border-gray-700 text-amber-400" : "bg-gray-50 border-gray-100 text-gray-600"}`}>
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="relative" ref={dropdownRef}>
              <button onClick={() => setProfileOpen(o => !o)} className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm font-bold tracking-wider flex items-center justify-center hover:bg-blue-700 transition">
                {initials}
              </button>
              {profileOpen && (
                <div className={`absolute right-0 mt-2 w-48 rounded-xl shadow-lg border py-1 z-50 ${isDarkMode ? "bg-[#1e293b] border-gray-700 text-gray-200" : "bg-white border-gray-100 text-gray-800"}`}>
                  <div className={`px-4 py-2.5border-b ${isDarkMode ? "border-gray-700" : "border-gray-100"}`}>
                    <p className="text-base font-semibold">{fullName}</p>
                    <p className="text-[11px] text-gray-400 truncate">{email}</p>
                  </div>
                  <Link href="/profile" onClick={() => setProfileOpen(false)} className={`flex items-center gap-2.5 px-4 py-2.5text-sm transition ${isDarkMode ? "hover:bg-gray-800 text-gray-300" : "hover:bg-gray-50 text-gray-700"}`}><UserIcon className="w-4 h-4 text-blue-500" /> Profile</Link>
                  <button onClick={() => signOut({ callbackUrl: "/auth/signin" })} className={`w-full flex items-center gap-2.5 px-4 py-2.5text-sm text-red-500 transition ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-50"}`}><LogOut className="w-4 h-4" /> Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-sm text-gray-400">Loading analytics…</div>
          ) : !data ? (
            <div className="flex items-center justify-center h-48 text-sm text-red-500">{loadError ? "Failed to load analytics data." : "Analytics data is unavailable."}</div>
          ) : (
            <>
              {/* KPI cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                { label: "Total Transactions", value: kpi!.total_transactions.toLocaleString(), color: isDarkMode ? "text-white" : "text-gray-900" },
                { label: "Approved", value: kpi!.approved_count.toLocaleString(), color: "text-emerald-600" },
                { label: "Flagged", value: kpi!.flagged_count.toLocaleString(), color: "text-amber-600" },
                { label: "Blocked", value: kpi!.blocked_count.toLocaleString(), color: "text-red-600" },
                { label: "Fraud Rate", value: `${kpi!.fraud_rate.toFixed(1)}%`, color: "text-red-600" },
                { label: "Avg Risk Score", value: kpi!.avg_risk_score.toFixed(1), color: "text-blue-600" },
                ].map(({ label, value, color }) => (
                <div key={label} className={`px-4 py-4 rounded-2xl border shadow-sm ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`}>
                  <p className={`text-xl font-bold ${color}`}>{value}</p>
                    <p className={`text-sm mt-0.5 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{label}</p>
                  </div>
                ))}
              </div>

              {/* Row 1: Trend + Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Area Chart */}
                <div className={`${card} lg:col-span-2`}>
                  <h3 className={`text-sm font-semibold mb-5 ${isDarkMode ? "text-white" : "text-gray-800"}`}>Transaction Volume & Fraud Trend</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={data.trend} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <defs>
                        {[["gradTotal","#3b82f6"],["gradFlagged","#f59e0b"],["gradBlocked","#ef4444"]].map(([id,c]) => (
                          <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor={c} stopOpacity={0.25} />
                            <stop offset="95%" stopColor={c} stopOpacity={0} />
                          </linearGradient>
                        ))}
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={grid} />
                      <XAxis dataKey="date" {...axis} tickLine={false} />
                      <YAxis {...axis} axisLine={false} tickLine={false} />
                      <Tooltip content={(p) => <ChartTip {...p} isDarkMode={isDarkMode} />} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "11px", paddingTop: "12px" }} />
                      <Area type="monotone" dataKey="total"   name="Total"   stroke="#3b82f6" fill="url(#gradTotal)"   strokeWidth={2} dot={false} />
                      <Area type="monotone" dataKey="flagged" name="Flagged" stroke="#f59e0b" fill="url(#gradFlagged)" strokeWidth={2} dot={false} />
                      <Area type="monotone" dataKey="blocked" name="Blocked" stroke="#ef4444" fill="url(#gradBlocked)" strokeWidth={2} dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Pie */}
                <div className={card}>
                  <h3 className={`text-sm font-semibold mb-5 ${isDarkMode ? "text-white" : "text-gray-800"}`}>Risk Distribution</h3>
                  <ResponsiveContainer width="100%" height={170}>
                    <PieChart>
                      <Pie data={data.risk_distribution} dataKey="value" cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={3} strokeWidth={0}>
                        {data.risk_distribution.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Pie>
                      <Tooltip content={(p) => <ChartTip {...p} isDarkMode={isDarkMode} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-3 space-y-1.5">
                    {data.risk_distribution.map(d => (
                      <div key={d.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                          <span className={isDarkMode ? "text-gray-300" : "text-gray-600"}>{d.name.replace(" Risk", "")}</span>
                        </div>
                        <span className="font-bold" style={{ color: d.color }}>{d.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Category Risk + Top Merchants */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Horizontal bar */}
                <div className={card}>
                  <h3 className={`text-sm font-semibold mb-5 ${isDarkMode ? "text-white" : "text-gray-800"}`}>Average Risk by Category</h3>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.category_risk} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={grid} />
                      <XAxis type="number" domain={[0,100]} {...axis} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="category" {...axis} axisLine={false} tickLine={false} width={85} />
                      <Tooltip content={(p) => <ChartTip {...p} isDarkMode={isDarkMode} />} />
                      <Bar dataKey="avg_risk" name="Avg Risk" radius={[0, 5, 5, 0]}>
                        {data.category_risk.map((e, i) => (
                          <Cell key={i} fill={e.avg_risk >= 70 ? "#ef4444" : e.avg_risk >= 50 ? "#f97316" : e.avg_risk >= 30 ? "#f59e0b" : "#10b981"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Top Merchants */}
                <div className={card}>
                  <h3 className={`text-sm font-semibold mb-5 ${isDarkMode ? "text-white" : "text-gray-800"}`}>Top Flagged Merchants</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className={`border-b ${isDarkMode ? "border-gray-700 text-gray-400" : "border-gray-200 text-gray-500"} text-xs`}>
                        <tr>
                          <th className="py-2 font-semibold" text-xs>Merchant</th>
                          <th className="py-2 font-semibold" text-xs>Flagged</th>
                          <th className="py-2 font-semibold" text-xs>Blocked</th>
                          <th className="py-2 font-semibold" text-xs>Peak risk</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>
                        {data.top_merchants.length === 0 ? (
                          <tr><td colSpan={4} className="py-8 text-center text-gray-400">No flagged merchants in this period.</td></tr>
                        ) : data.top_merchants.map(merchant => (
                          <tr key={merchant.merchant}>
                            <td className={`py-4 font-medium ${isDarkMode ? "text-gray-200" : "text-gray-700"}`}>{merchant.merchant}</td>
                            <td className="py-4 text-amber-500">{merchant.flagged}</td>
                            <td className="py-4 text-red-500">{merchant.blocked}</td>
                            <td className={`py-4 font-bold ${merchant.peak_risk >= 80 ? "text-red-600" : "text-orange-500"}`}>{merchant.peak_risk}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}