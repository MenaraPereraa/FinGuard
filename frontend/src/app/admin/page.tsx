'use client';

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Users, ShieldCheck, SlidersHorizontal, ScrollText, Ban } from "lucide-react";
import Navigation from "@/components/Navigation";
import AdminHeaderActions from "@/components/AdminHeaderActions";
import { useTheme } from "@/context/ThemeContext";
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

interface AdminUser { id:number; role:"ADMIN"|"ANALYST" }
interface RiskRule { id:number; enabled:boolean }
interface AuditEntry { id:number; transaction_reference:string; merchant:string; action:string; performed_by:string; note:string; created_at:string }
interface AnalyticsData { kpi:{approved_count:number;flagged_count:number;blocked_count:number}; trend:{date:string;total:number;flagged:number;blocked:number}[]; category_risk:{category:string;avg_risk:number;tx_count:number}[] }

export default function AdminOverviewPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { isDarkMode, setIsDarkMode } = useTheme();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [rules, setRules] = useState<RiskRule[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [blockedVolume, setBlockedVolume] = useState(0);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.replace("/auth/signin");
      return;
    }
    if (session?.user?.role !== "ADMIN") router.replace("/dashboard");
  }, [router, session?.user?.role, status]);

  const load = useCallback(async () => {
    try {
      const [u, r, a, t, n] = await Promise.all([
        fetch("/api/admin/users", { cache:"no-store" }),
        fetch("/api/admin/rules", { cache:"no-store" }),
        fetch("/api/admin/audit-logs", { cache:"no-store" }),
        fetch("/api/transactions?status=BLOCKED&range=90d", { cache:"no-store" }),
        fetch("/api/analytics?range=30d", { cache:"no-store" }),
      ]);
      if (![u,r,a,t,n].every(res => res.ok)) {
        const failedStatus = [u,r,a,t,n].find(res => !res.ok)?.status;
        throw new Error(`Admin overview request failed (${failedStatus ?? "unknown status"})`);
      }
      const [usersData, rulesData, auditData, blockedData, analyticsData] = await Promise.all([u.json(),r.json(),a.json(),t.json(),n.json()]);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setRules(Array.isArray(rulesData) ? rulesData : []);
      setAudit(Array.isArray(auditData) ? auditData : []);
      setBlockedVolume(Array.isArray((blockedData as {items?: unknown[]}).items) ? ((blockedData as {items: Array<{amount:number}>}).items.reduce((sum, tx) => sum + Number(tx.amount || 0), 0)) : 0);
      setAnalytics({
        kpi: analyticsData?.kpi ?? { approved_count:0, flagged_count:0, blocked_count:0 },
        trend: Array.isArray(analyticsData?.trend) ? analyticsData.trend : [],
        category_risk: Array.isArray(analyticsData?.category_risk) ? analyticsData.category_risk : [],
      });
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role !== "ADMIN") return;
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, session?.user?.role, status]);

  const card = `rounded-2xl border p-5 shadow-sm ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`;
  const adminCount = users.filter(u => u.role === "ADMIN").length;
  const analystCount = users.filter(u => u.role === "ANALYST").length;
  const reviewedCount = audit.filter(a => a.action === "APPROVED" || a.action === "BLOCKED").length;
  const kpis = [
    { label:"Total Users", value:users.length, icon:Users, color:"text-blue-500" },
    { label:"Admins / Analysts", value:`${adminCount} / ${analystCount}`, icon:ShieldCheck, color:"text-violet-500" },
    { label:"Active Fraud Rules", value:rules.filter(r => r.enabled).length, icon:SlidersHorizontal, color:"text-emerald-500" },
    { label:"Reviewed Alerts", value:reviewedCount, icon:ScrollText, color:"text-amber-500" },
    { label:"Blocked Volume", value:`LKR ${blockedVolume.toLocaleString()}`, icon:Ban, color:"text-red-500" },
  ];

  if (status === "loading" || status === "unauthenticated") return null;
  if (session?.user?.role !== "ADMIN") return null;

  return (
    <div className={`flex h-screen ${isDarkMode ? "bg-[#0b1120] text-gray-100" : "bg-[#F8FAFC] text-gray-900"}`}>
      <aside className="hidden md:flex"><Navigation role="ADMIN" isDarkMode={isDarkMode} /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`h-16 border-b flex items-center justify-between px-8 ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          <div><h1 className="text-base font-semibold">Admin Overview</h1><p className="text-sm text-gray-400">System-wide health and control center</p></div>
          <AdminHeaderActions isDarkMode={isDarkMode} setIsDarkMode={setIsDarkMode} />
        </header>
        <main className="flex-1 overflow-y-auto p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            {kpis.map(k => <div key={k.label} className={card}><k.icon className={`w-5 h-5 ${k.color}`}/><p className="mt-3 text-sm text-gray-400">{k.label}</p><p className="mt-1 text-xl font-bold">{loading ? "—" : k.value}</p></div>)}
          </div>
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className={`${card} p-5`}>
              <h2 className="text-base font-semibold">System Traffic & Fraud Trend</h2>
              <p className="mt-1 text-sm text-gray-400">Daily transactions, flagged and blocked</p>
              <div className="mt-5 h-64">
                <ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics?.trend ?? []}><defs><linearGradient id="adminTotal" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke={isDarkMode?"#374151":"#e5e7eb"}/><XAxis dataKey="date" tick={{fontSize:10,fill:isDarkMode?"#9ca3af":"#6b7280"}}/><YAxis tick={{fontSize:10,fill:isDarkMode?"#9ca3af":"#6b7280"}}/><Tooltip/><Area type="monotone" dataKey="total" name="Total" stroke="#3b82f6" fill="url(#adminTotal)"/><Area type="monotone" dataKey="blocked" name="Blocked" stroke="#ef4444" fill="transparent"/><Area type="monotone" dataKey="flagged" name="Flagged" stroke="#f59e0b" fill="transparent"/></AreaChart></ResponsiveContainer>
              </div>
            </div>
            <div className={`${card} p-5`}>
              <h2 className="text-base font-semibold">Decision & Risk Breakdown</h2>
              <p className="mt-1 text-sm text-gray-400">Approved vs flagged vs blocked and risk categories</p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-52"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={[{name:"Approved",value:analytics?.kpi.approved_count??0,color:"#10b981"},{name:"Flagged",value:analytics?.kpi.flagged_count??0,color:"#f59e0b"},{name:"Blocked",value:analytics?.kpi.blocked_count??0,color:"#ef4444"}]} dataKey="value" innerRadius={42} outerRadius={70} paddingAngle={3}>{[{color:"#10b981"},{color:"#f59e0b"},{color:"#ef4444"}].map((d,i)=><Cell key={i} fill={d.color}/>)}</Pie><Tooltip/><Legend wrapperStyle={{fontSize:"11px"}}/></PieChart></ResponsiveContainer></div>
                <div className="h-52"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics?.category_risk ?? []} layout="vertical"><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDarkMode?"#374151":"#e5e7eb"}/><XAxis type="number" domain={[0,100]} tick={{fontSize:10,fill:isDarkMode?"#9ca3af":"#6b7280"}}/><YAxis type="category" dataKey="category" width={58} tick={{fontSize:10,fill:isDarkMode?"#9ca3af":"#6b7280"}}/><Tooltip/><Bar dataKey="avg_risk" name="Avg Risk" radius={[0,5,5,0]} fill="#3b82f6"/></BarChart></ResponsiveContainer></div>
              </div>
            </div>
          </section>
          <section className={`${card} overflow-hidden p-0`}>
            <div className={`px-5 py-4 border-b ${isDarkMode ? "border-gray-800" : "border-gray-100"}`}><h2 className="text-base font-semibold">Recent System Audit Activity</h2></div>
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead className={isDarkMode ? "text-xs text-gray-400" : "text-xs text-gray-500"}><tr>{["Time","Reference","Merchant","Decision","Performed By","Note"].map(h => <th key={h} className="px-5 py-4 text-left text-xs">{h}</th>)}</tr></thead><tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>{audit.slice(0,10).map(a => <tr key={a.id}><td className="px-5 py-4 text-gray-400">{new Date(a.created_at).toLocaleString()}</td><td className="px-5 py-4 font-mono text-blue-500">{a.transaction_reference}</td><td className="px-5 py-4">{a.merchant}</td><td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${a.action === "APPROVED" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{a.action}</span></td><td className="px-5 py-4">{a.performed_by}</td><td className="px-5 py-4 text-gray-400">{a.note || "—"}</td></tr>)}</tbody></table></div>
          </section>
        </main>
      </div>
    </div>
  );
}
