'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Search, Download, Moon, Sun, User as UserIcon, LogOut, X, ChevronUp, ChevronDown, Plus } from "lucide-react";
import Navigation from "@/components/Navigation";
import { useTheme } from "@/context/ThemeContext";
import { getInitials } from "@/lib/user";
import { showToast } from "nextjs-toast-notify";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import PdfPreviewModal from "@/components/PdfPreviewModal";

interface Transaction {
  id: number;
  reference: string;
  merchant: string;
  category: string;
  amount: number;
  currency: string;
  risk_score: number;
  status: "APPROVED" | "FLAGGED" | "BLOCKED";
  location: string;
  card_last4: string;
  ip_address: string;
  risk_factors: string[];
  created_at: string;
  reviewed_by: string | null;
  review_note: string | null;
  reviewed_at: string | null;
}

interface TransactionListResponse {
  items: Transaction[];
  total: number;
  counts: { total: number; approved: number; flagged: number; blocked: number };
}

interface AuditEntry {
  action: string;
  performed_by: string;
  note: string | null;
  created_at: string;
}

interface TransactionDetail {
  transaction: Transaction;
  audit: AuditEntry[];
}

type SortKey = "created_at" | "amount" | "risk_score";

function SortButton({ label, active, direction, onClick }: { label: string; active: boolean; direction: "asc" | "desc"; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1 transition hover:text-blue-500">
      {label}
      {active ? (direction === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : null}
    </button>
  );
}

function statusClass(s: string) {
  if (s === "APPROVED") return "bg-emerald-50 text-emerald-700";
  if (s === "FLAGGED") return "bg-amber-50 text-amber-700";
  return "bg-red-50 text-red-700";
}

function riskColor(score: number) {
  if (score >= 80) return "text-red-600";
  if (score >= 60) return "text-orange-500";
  if (score >= 35) return "text-amber-500";
  return "text-emerald-600";
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function statusCount(items: Transaction[], status: Transaction["status"]) {
  return items.filter(t => t.status === status).length;
}

function Drawer({ txId, onClose, isDarkMode }: { txId: number; onClose: () => void; isDarkMode: boolean }) {
  const [data, setData] = useState<TransactionDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/transactions/${txId}`, { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(result => { if (active) setData(result); })
      .catch(console.error)
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [txId]);

  const card = `rounded-xl border p-4 ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-gray-50 border-gray-100"}`;
  const tx = data?.transaction;
  const audit = data?.audit ?? [];

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div className={`w-full max-w-lg flex flex-col border-l overflow-y-auto ${isDarkMode ? "bg-[#0f172a] border-gray-800 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}>
        <div className={`flex items-center justify-between px-6 py-4 border-b ${isDarkMode ? "border-gray-800" : "border-gray-100"}`}>
          <div>
            <p className="text-sm text-gray-400 font-medium">Transaction Detail</p>
            {tx && <p className="text-sm font-bold text-blue-500 font-mono mt-0.5">{tx.reference}</p>}
          </div>
          <button onClick={onClose} className={`p-1.5 rounded-lg transition ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">Loading…</div>
        ) : !tx ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">Failed to load.</div>
        ) : (
          <div className="p-6 space-y-5">
            <div className={card}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-gray-400 mb-1">Merchant</p>
                  <p className={`text-base font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{tx.merchant}</p>
                  <p className="text-sm text-gray-400 mt-0.5">{tx.category}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusClass(tx.status)}`}>{tx.status}</span>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className="text-sm text-gray-400">Amount</p>
                  <p className={`text-2xl font-black mt-0.5 tabular-nums ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                    {tx.currency} {tx.amount.toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-400">Risk Score</p>
                  <p className={`text-2xl font-black mt-0.5 tabular-nums ${riskColor(tx.risk_score)}`}>
                    {tx.risk_score}
                    <span className="text-sm font-medium text-gray-400">/100</span>
                  </p>
                </div>
              </div>
            </div>

            <div>
              <p className={`text-sm font-semibold uppercase tracking-wider mb-2.5 ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>Details</p>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: "Time", value: fmt(tx.created_at) },
                  { label: "Location", value: tx.location },
                  { label: "Card", value: `•••• ${tx.card_last4}` },
                  { label: "IP Address", value: tx.ip_address },
                ].map(({ label, value }) => (
                  <div key={label} className={card}>
                    <p className="text-sm uppercase font-semibold text-gray-400 mb-1">{label}</p>
                    <p className={`text-sm font-semibold truncate ${isDarkMode ? "text-gray-200" : "text-gray-700"}`}>{value}</p>
                  </div>
                ))}
              </div>
            </div>

            {tx.risk_factors?.length > 0 && (
              <div>
                <p className={`text-sm font-semibold uppercase tracking-wider mb-2.5 ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>Risk Factors</p>
                <div className="space-y-2">
                  {tx.risk_factors.map((rf, i) => (
                    <div key={i} className={`px-3 py-2 rounded-lg border text-sm font-medium text-red-600 ${isDarkMode ? "bg-red-500/10 border-red-500/20" : "bg-red-50 border-red-100"}`}>
                      {rf}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tx.reviewed_by && (
              <div>
                <p className={`text-sm font-semibold uppercase tracking-wider mb-2.5 ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>Review</p>
                <div className={card}>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className={`text-sm font-semibold ${isDarkMode ? "text-gray-200" : "text-gray-700"}`}>{tx.reviewed_by}</p>
                    <p className="text-sm text-gray-400">{tx.reviewed_at ? fmt(tx.reviewed_at) : ""}</p>
                  </div>
                  {tx.review_note && <p className={`text-sm italic ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{tx.review_note}</p>}
                </div>
              </div>
            )}

            {audit.length > 0 && (
              <div>
                <p className={`text-sm font-semibold uppercase tracking-wider mb-2.5 ${isDarkMode ? "text-gray-500" : "text-gray-400"}`}>Audit Log</p>
                <div className="space-y-2">
                  {audit.map((a, i) => (
                    <div key={i} className={`px-3 py-2.5 rounded-lg border ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-gray-50 border-gray-100"}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-sm font-bold ${a.action === "APPROVED" ? "text-emerald-600" : "text-red-600"}`}>{a.action}</span>
                        <span className="text-sm text-gray-400">{fmt(a.created_at)}</span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">by {a.performed_by}</p>
                      {a.note && <p className={`text-sm italic mt-1 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{a.note}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TransactionsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { isDarkMode, setIsDarkMode } = useTheme();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [resultTotal, setResultTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState({ total: 0, approved: 0, flagged: 0, blocked: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [liveStream, setLiveStream] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [rangeFilter, setRangeFilter] = useState("90d");
  const [filtersReady, setFiltersReady] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newTransactionOpen, setNewTransactionOpen] = useState(false);
  const [creatingTransaction, setCreatingTransaction] = useState(false);
  const [newTransaction, setNewTransaction] = useState({
    merchant: "",
    category: "Groceries",
    amount: "",
    currency: "LKR",
    location: "Colombo, LK",
    card_last4: "4242",
  });
  const [page, setPage] = useState(1);
  const PER_PAGE = 8;
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const status = params.get("status") ?? "ALL";
      const range = params.get("range") ?? "90d";
      if (["ALL", "APPROVED", "FLAGGED", "BLOCKED", "FLAGGED,BLOCKED"].includes(status)) {
        setStatusFilter(status);
      }
      if (["7d", "30d", "90d", "all"].includes(range)) {
        setRangeFilter(range);
      }
      setFiltersReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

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
    const h = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: statusFilter, range: rangeFilter });
      params.set("limit", String(PER_PAGE));
      params.set("offset", String((page - 1) * PER_PAGE));
      params.set("sort", sortKey);
      params.set("direction", sortDir);
      if (search) params.set("search", search);
      const res = await fetch(`/api/transactions?${params}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json() as TransactionListResponse;
        setTransactions(Array.isArray(data.items) ? data.items : []);
        setResultTotal(data.total ?? 0);
        setStatusCounts(data.counts ?? { total: 0, approved: 0, flagged: 0, blocked: 0 });
      } else {
        console.error("transactions request failed", res.status);
        setTransactions([]);
        setResultTotal(0);
        setStatusCounts({ total: 0, approved: 0, flagged: 0, blocked: 0 });
      }
    } catch (e) {
      console.error(e);
      setTransactions([]);
      setResultTotal(0);
      setStatusCounts({ total: 0, approved: 0, flagged: 0, blocked: 0 });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, rangeFilter, search, page, sortKey, sortDir]);

  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role === "ADMIN" || !filtersReady) return;
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [filtersReady, load, session?.user?.role, status]);

  const createTransaction = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreatingTransaction(true);
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newTransaction, amount: Number(newTransaction.amount) }),
      });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Could not create transaction.");
      }
      showToast.success("Transaction created successfully.", { duration: 3000, position: "top-right" });
      setNewTransactionOpen(false);
      setNewTransaction({ merchant: "", category: "Groceries", amount: "", currency: "LKR", location: "Colombo, LK", card_last4: "4242" });
      setPage(1);
      await load();
    } catch (error) {
      console.error("transaction create failed:", error);
      showToast.error(error instanceof Error ? error.message : "Could not create transaction.", { duration: 4000, position: "top-right" });
    } finally {
      setCreatingTransaction(false);
    }
  };

  useEffect(() => {
    if (!liveStream || status !== "authenticated" || session?.user?.role === "ADMIN") return;
    const merchants = ["GreenMart", "TechHub", "Metro Travel", "Daily Groceries", "Cloud Services"];
    const categories = ["Groceries", "Electronics", "Travel", "Other", "Crypto"];
    const locations = ["Colombo, LK", "Kandy, LK", "London, UK", "New York, US"];
    const timer = window.setInterval(() => {
      const payload = {
        merchant: merchants[Math.floor(Math.random() * merchants.length)],
        category: categories[Math.floor(Math.random() * categories.length)],
        amount: Number((25 + Math.random() * 180000).toFixed(2)),
        currency: "LKR",
        location: locations[Math.floor(Math.random() * locations.length)],
        card_last4: String(Math.floor(1000 + Math.random() * 9000)),
        ip_address: `203.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
      };
      void fetch("/api/transactions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        .then(response => { if (response.ok) void load(); });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [liveStream, load, session?.user?.role, status]);

  const paginated = transactions;
  const totalPages = Math.ceil(resultTotal / PER_PAGE);

  const toggleSort = (k: typeof sortKey) => {
    if (sortKey === k) setSortDir(d => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(k);
      setSortDir("desc");
    }
  };

  const exportPDF = async () => {
    setExporting(true);
    try {
      const allTransactions: Transaction[] = [];
      let total = 0;
      do {
        const params = new URLSearchParams({
          status: statusFilter,
          range: rangeFilter,
          sort: sortKey,
          direction: sortDir,
          limit: "100",
          offset: String(allTransactions.length),
        });
        if (search) params.set("search", search);
        const response = await fetch(`/api/transactions?${params}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not export transactions.");
        const data = await response.json() as TransactionListResponse;
        total = data.total;
        allTransactions.push(...data.items);
        if (data.items.length === 0) break;
      } while (allTransactions.length < total);

      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const generatedAt = new Date();
      doc.setFillColor(37, 99, 235);
      doc.rect(0, 0, 842, 54, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text("FinGuard", 40, 34);
      doc.setFontSize(12);
      doc.text("Transaction Risk Report", 650, 34);
      doc.setTextColor(51, 65, 85);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(`Generated: ${generatedAt.toLocaleString()}`, 40, 78);
      doc.text(`Records: ${allTransactions.length}  •  Total: ${total}  •  Approved: ${statusCount(allTransactions, "APPROVED")}  •  Flagged: ${statusCount(allTransactions, "FLAGGED")}  •  Blocked: ${statusCount(allTransactions, "BLOCKED")}`, 40, 94);

      autoTable(doc, {
        startY: 112,
        head: [["Reference", "Merchant", "Category", "Amount", "Risk Score", "Status", "Timestamp"]],
        body: allTransactions.map(t => [t.reference, t.merchant, t.category, `${t.currency} ${t.amount.toLocaleString()}`, String(t.risk_score), t.status, new Date(t.created_at).toLocaleString()]),
        theme: "grid",
        headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        styles: { fontSize: 8, cellPadding: 5, overflow: "linebreak" },
        margin: { left: 40, right: 40 },
      });

      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      const url = URL.createObjectURL(doc.output("blob"));
      setPdfUrl(url);
    } catch (error) {
      showToast.error(error instanceof Error ? error.message : "Could not export transactions.", { duration: 3000, position: "top-right" });
    } finally {
      setExporting(false);
    }
  };


  if (status === "loading" || status === "unauthenticated") return null;
  if (session?.user?.role === "ADMIN") return null;

  return (
    <div className={`flex h-screen font-sans transition-colors duration-300 ${isDarkMode ? "bg-[#0b1120] text-gray-100" : "bg-[#F8FAFC] text-gray-900"}`}>
      <aside className="hidden md:flex">
        <Navigation role={role} isDarkMode={isDarkMode} />
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className={`h-16 border-b flex items-center justify-between px-8 z-20 transition-colors ${isDarkMode ? "bg-[#0f172a] border-gray-800" : "bg-white border-gray-200"}`}>
          <h1 className="text-base font-semibold">Transactions</h1>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLiveStream(value => !value)}
              aria-pressed={liveStream}
              className={`flex items-center gap-2 rounded-full border px-3 py-2.5 text-sm font-semibold transition ${liveStream ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500" : isDarkMode ? "border-gray-700 text-gray-400" : "border-gray-200 text-gray-500"}`}
            >
              <span className={`h-2 w-2 rounded-full ${liveStream ? "animate-pulse bg-emerald-500" : "bg-gray-400"}`} />
              Live Stream: {liveStream ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => void exportPDF()}
              disabled={exporting}
              className={`px-3 py-2.5 border rounded-xl text-sm font-medium flex items-center gap-1.5 transition disabled:opacity-50 ${isDarkMode ? "border-gray-700 text-gray-300 hover:bg-gray-800" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              <Download className="w-3.5 h-3.5" /> {exporting ? "Generating…" : "Export PDF"}
            </button>
            <button
              onClick={() => setNewTransactionOpen(true)}
              className="px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" /> New Transaction
            </button>
            <button
              onClick={() => setIsDarkMode(d => !d)}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${isDarkMode ? "bg-gray-800 border-gray-700 text-amber-400" : "bg-gray-50 border-gray-100 text-gray-600"}`}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setProfileOpen(o => !o)}
                className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm font-bold tracking-wider flex items-center justify-center hover:bg-blue-700 transition"
              >
                {initials || ""}
              </button>
              {profileOpen && (
                <div className={`absolute right-0 mt-2 w-48 rounded-xl shadow-lg border py-1 z-50 ${isDarkMode ? "bg-[#1e293b] border-gray-700 text-gray-200" : "bg-white border-gray-100 text-gray-800"}`}>
                  <div className={`px-4 py-2.5border-b ${isDarkMode ? "border-gray-700" : "border-gray-100"}`}>
                    <p className="text-base font-semibold">{fullName}</p>
                    <p className="text-[11px] text-gray-400 truncate">{email}</p>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setProfileOpen(false)}
                    className={`flex items-center gap-2.5 px-4 py-2.5text-sm transition ${isDarkMode ? "hover:bg-gray-800 text-gray-300" : "hover:bg-gray-50 text-gray-700"}`}
                  >
                    <UserIcon className="w-4 h-4 text-blue-500" /> Profile
                  </Link>
                  <button
                    onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                    className={`w-full flex items-center gap-2.5 px-4 py-2.5text-sm text-red-500 transition ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-50"}`}
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 space-y-5">
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: "Total", value: statusCounts.total, color: "text-blue-600" },
              { label: "Approved", value: statusCounts.approved, color: "text-emerald-600" },
              { label: "Flagged", value: statusCounts.flagged, color: "text-amber-600" },
              { label: "Blocked", value: statusCounts.blocked, color: "text-red-600" },
            ].map(({ label, value, color }) => (
              <div key={label} className={`px-5 py-4 rounded-2xl border shadow-sm ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`}>
                <p className={`text-xl font-bold ${color}`}>{value}</p>
                <p className={`text-sm mt-0.5 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{label}</p>
              </div>
            ))}
          </div>

          <div className={`p-5 rounded-2xl border shadow-sm ${isDarkMode ? "bg-[#1e293b] border-gray-800" : "bg-white border-gray-200"}`}>
            <div className="flex flex-wrap gap-3">
              <div className={`flex-1 min-w-[220px] flex items-center gap-2 px-3 py-2 border rounded-xl text-sm ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`}>
                <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <input
                  value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search reference or merchant…"
                  className="w-full bg-transparent outline-none text-sm placeholder-gray-400"
                />
                {search && (
                  <button onClick={() => { setSearch(""); setPage(1); }}>
                    <X className="w-3.5 h-3.5 text-gray-400" />
                  </button>
                )}
              </div>
              <select
                value={statusFilter}
                onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                className={`px-3 py-2 border rounded-xl text-sm outline-none ${isDarkMode ? "bg-[#0f172a] border-gray-700 text-gray-200" : "bg-white border-gray-200 text-gray-700"}`}
              >
                <option value="ALL">All Statuses</option>
                <option value="APPROVED">Approved</option>
                <option value="FLAGGED">Flagged</option>
                <option value="BLOCKED">Blocked</option>
                <option value="FLAGGED,BLOCKED">Flagged + Blocked</option>
              </select>
              <select
                value={rangeFilter}
                onChange={e => { setRangeFilter(e.target.value); setPage(1); }}
                aria-label="Transaction date range"
                className={`px-3 py-2 border rounded-xl text-sm outline-none ${isDarkMode ? "bg-[#0f172a] border-gray-700 text-gray-200" : "bg-white border-gray-200 text-gray-700"}`}
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="all">All time</option>
              </select>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs">
                  <tr className={`border-b ${isDarkMode ? "border-gray-700 text-gray-400" : "border-gray-200 text-gray-400"}`}>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs>Reference</th>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs>Merchant</th>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs>Category</th>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs><SortButton active={sortKey === "amount"} direction={sortDir} onClick={() => toggleSort("amount")} label="Amount" /></th>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs><SortButton active={sortKey === "risk_score"} direction={sortDir} onClick={() => toggleSort("risk_score")} label="Risk" /></th>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs>Status</th>
                    <th className="pb-3 font-semibold uppercase tracking-wide" text-xs><SortButton active={sortKey === "created_at"} direction={sortDir} onClick={() => toggleSort("created_at")} label="Time" /></th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? "divide-gray-800" : "divide-gray-100"}`}>
                  {loading ? (
                    <tr><td colSpan={7} className="py-12 text-center text-gray-400">Loading…</td></tr>
                  ) : paginated.length === 0 ? (
                    <tr><td colSpan={7} className="py-12 text-center text-gray-400">No transactions found.</td></tr>
                  ) : (
                    paginated.map(tx => (
                      <tr
                        key={tx.id}
                        onClick={() => setSelectedId(tx.id)}
                        className={`cursor-pointer transition-colors ${isDarkMode ? "hover:bg-gray-800/40" : "hover:bg-gray-50"}`}
                      >
                        <td className="py-4 font-bold text-blue-500 font-mono">{tx.reference}</td>
                        <td className={`py-4 font-medium ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{tx.merchant}</td>
                        <td className="py-4 text-gray-400">{tx.category}</td>
                        <td className={`py-4 font-semibold tabular-nums ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                          {tx.currency} {tx.amount.toLocaleString()}
                        </td>
                        <td className={`py-4 font-bold tabular-nums ${riskColor(tx.risk_score)}`}>{tx.risk_score}</td>
                        <td className="py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusClass(tx.status)}`}>{tx.status}</span>
                        </td>
                        <td className="py-4 text-gray-400">{fmt(tx.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {resultTotal > PER_PAGE && (
              <div className={`flex items-center justify-between pt-4 border-t mt-4 text-sm ${isDarkMode ? "border-gray-800 text-gray-400" : "border-gray-100 text-gray-500"}`}>
                <span>Showing {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, resultTotal)} of {resultTotal} • Page {page} of {totalPages}</span>
                <div className="flex gap-1.5">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                    className={`px-3 py-2.5 rounded-lg border transition disabled:opacity-40 ${isDarkMode ? "border-gray-700 hover:bg-gray-800" : "border-gray-200 hover:bg-gray-50"}`}
                  >
                    ← Prev
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                    className={`px-3 py-2.5 rounded-lg border transition disabled:opacity-40 ${isDarkMode ? "border-gray-700 hover:bg-gray-800" : "border-gray-200 hover:bg-gray-50"}`}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {selectedId !== null && <Drawer key={selectedId} txId={selectedId} onClose={() => setSelectedId(null)} isDarkMode={isDarkMode} />}
      {newTransactionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={event => {
          if (event.target === event.currentTarget && !creatingTransaction) setNewTransactionOpen(false);
        }}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-transaction-title"
            className={`w-full max-w-lg rounded-2xl border shadow-2xl ${isDarkMode ? "bg-[#1e293b] border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}
          >
            <div className={`flex items-center justify-between border-b px-6 py-4 ${isDarkMode ? "border-gray-700" : "border-gray-100"}`}>
              <div>
                <h2 id="new-transaction-title" className="text-base font-bold">New Transaction</h2>
                <p className="mt-1 text-sm text-gray-400">Create a transaction and run it through fraud risk rules.</p>
              </div>
              <button type="button" onClick={() => setNewTransactionOpen(false)} disabled={creatingTransaction} aria-label="Close dialog" className="rounded-lg p-2 text-gray-400 hover:bg-gray-500/10 disabled:opacity-50">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={createTransaction} className="space-y-4 p-6">
              <label className="block text-sm font-medium">
                Merchant
                <input required maxLength={120} value={newTransaction.merchant} onChange={event => setNewTransaction({ ...newTransaction, merchant: event.target.value })} className={`mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-blue-500 ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Category
                  <select value={newTransaction.category} onChange={event => setNewTransaction({ ...newTransaction, category: event.target.value })} className={`mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-white border-gray-200"}`}>
                    {["Groceries", "Electronics", "Travel", "Crypto", "Gambling", "Wire Transfer"].map(category => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Amount
                  <input required type="number" min="0.01" step="0.01" value={newTransaction.amount} onChange={event => setNewTransaction({ ...newTransaction, amount: event.target.value })} className={`mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-blue-500 ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`} />
                </label>
                <label className="block text-sm font-medium">
                  Currency
                  <input required maxLength={3} value={newTransaction.currency} onChange={event => setNewTransaction({ ...newTransaction, currency: event.target.value.toUpperCase() })} className={`mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-blue-500 ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`} />
                </label>
                <label className="block text-sm font-medium">
                  Location
                  <select value={newTransaction.location} onChange={event => setNewTransaction({ ...newTransaction, location: event.target.value })} className={`mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-white border-gray-200"}`}>
                    {["Colombo, LK", "Kandy, LK", "London, UK", "Moscow, RU", "New York, US"].map(location => <option key={location}>{location}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium sm:col-span-2">
                  Card last 4 digits
                  <input required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={newTransaction.card_last4} onChange={event => setNewTransaction({ ...newTransaction, card_last4: event.target.value.replace(/\D/g, "").slice(0, 4) })} className={`mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-blue-500 ${isDarkMode ? "bg-[#0f172a] border-gray-700" : "bg-gray-50 border-gray-200"}`} />
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setNewTransactionOpen(false)} disabled={creatingTransaction} className={`rounded-xl border px-4 py-2.5 text-sm font-medium disabled:opacity-50 ${isDarkMode ? "border-gray-700 hover:bg-gray-700" : "border-gray-200 hover:bg-gray-50"}`}>Cancel</button>
                <button type="submit" disabled={creatingTransaction} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{creatingTransaction ? "Creating…" : "Create Transaction"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      <PdfPreviewModal
        url={pdfUrl}
        filename="finguard-transaction-risk-report.pdf"
        isDarkMode={isDarkMode}
        onClose={() => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }}
      />
    </div>
  );
}