'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { 
    ArrowRight,
    Moon,
    Sun,
    User as UserIcon,
    LogOut
} from "lucide-react";
import Navigation from "@/components/Navigation";
import {
    BarChart, Bar, CartesianGrid, Cell, Legend, Pie, PieChart,
    ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

interface Transaction {
    id: number;
    reference: string;
    created_at: string;
    category: string;
    merchant: string;
    amount: number;
    currency: string;
    status: "APPROVED" | "FLAGGED" | "BLOCKED";
}

interface AnalyticsData {
    kpi: {
        total_transactions: number;
        flagged_count: number;
        blocked_count: number;
        approved_count: number;
        avg_risk_score: number;
    };
    trend: { date: string; total: number; flagged: number; blocked: number }[];
    risk_distribution: { name: string; value: number; color: string }[];
}

export default function AnalystDashboardLayout() {
    const { data: session } = useSession();
    
    // Light theme default asnyasathi false thevlele ahe
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Session madhun logged-in user che details ghene
    const fullName = session?.user?.name || "John Doe";
    const email = session?.user?.email || "john@gmail.com";

    const nameParts = fullName.trim().split(" ");
    const firstName = nameParts[0] || "User";
    const lastName = nameParts.slice(1).join(" ") || "";

    // First name ani Last name che initials tayar karne (eg: JD)
    const getInitials = (fname: string, lname: string) => {
        const firstInitial = fname ? fname.charAt(0) : "";
        const lastInitial = lname ? lname.charAt(0) : "";
        return `${firstInitial}${lastInitial}`.toUpperCase() || "U";
    };

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setProfileOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState(false);

    const loadDashboardData = useCallback(async () => {
        setDashboardLoading(true);
        setDashboardError(false);
        try {
            const [transactionsResponse, analyticsResponse] = await Promise.all([
                fetch("/api/transactions?range=30d", { cache: "no-store" }),
                fetch("/api/analytics?range=30d", { cache: "no-store" }),
            ]);
            if (!transactionsResponse.ok || !analyticsResponse.ok) {
                throw new Error("Unable to load dashboard data.");
            }
            const [transactionData, analyticsData] = await Promise.all([
                transactionsResponse.json() as Promise<Transaction[]>,
                analyticsResponse.json() as Promise<AnalyticsData>,
            ]);
            setTransactions(Array.isArray(transactionData) ? transactionData : []);
            setAnalytics(analyticsData);
        } catch (error) {
            console.error("dashboard data load failed:", error);
            setDashboardError(true);
            setTransactions([]);
            setAnalytics(null);
        } finally {
            setDashboardLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!session?.user) return;
        const timer = window.setTimeout(() => { void loadDashboardData(); }, 0);
        return () => window.clearTimeout(timer);
    }, [loadDashboardData, session?.user]);

    const trend = (analytics?.trend ?? []).map(item => ({
        ...item,
        approved: Math.max(0, item.total - item.flagged - item.blocked),
        label: new Date(`${item.date}T00:00:00`).toLocaleDateString([], { month: "short", day: "numeric" }),
    }));

    const handleLogout = async () => {
        await signOut({ callbackUrl: '/auth/signin' });
    };

    return (
        <div className={`flex h-screen font-sans transition-colors duration-300 ${isDarkMode ? 'bg-[#0b1120] text-gray-100' : 'bg-[#F8FAFC] text-gray-900'}`}>
            
            {/* Sidebar */}
            <aside className="hidden md:flex">
                <Navigation role="ANALYST" isDarkMode={isDarkMode} />
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                
                {/* Top Header */}
                <header className={`h-16 border-b flex items-center justify-between px-8 z-20 transition-colors duration-300 ${isDarkMode ? 'bg-[#0f172a] border-gray-800 text-white' : 'bg-white border-gray-200 text-gray-700'}`}>
                    <h1 className="text-sm font-semibold">Dashboard</h1>
                    
                    <div className="flex items-center gap-4">
                        {/* Theme Toggle Button */}
                        <button 
                            onClick={() => setIsDarkMode(!isDarkMode)}
                            className={`w-9 h-9 rounded-full border flex items-center justify-center transition shadow-sm ${isDarkMode ? 'bg-gray-800 border-gray-700 text-amber-400 hover:bg-gray-700' : 'bg-gray-50 border-gray-100 text-gray-600 hover:bg-gray-100'}`}
                            title="Toggle Theme"
                        >
                            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                        </button>

                        {/* Profile Dropdown Container */}
                        <div className="relative" ref={dropdownRef}>
                            <button 
                                onClick={() => setProfileOpen(!profileOpen)}
                                className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-xs shadow-inner hover:bg-blue-700 transition focus:outline-none"
                            >
                                {getInitials(firstName, lastName)}
                            </button>

                            {/* Dropdown Menu */}
                            {profileOpen && (
                                <div className={`absolute right-0 mt-2 w-48 rounded-xl shadow-lg border py-1 z-50 ${isDarkMode ? 'bg-[#1e293b] border-gray-700 text-gray-200' : 'bg-white border-gray-100 text-gray-800'}`}>
                                    <div className="px-4 py-2 border-b border-gray-500/10">
                                        <p className="text-xs font-semibold">{firstName} {lastName}</p>
                                        <p className="text-[11px] text-gray-400 truncate">{email}</p>
                                    </div>

                                    <Link 
                                        href="/profile"
                                        onClick={() => setProfileOpen(false)}
                                        className={`flex items-center gap-2.5 px-4 py-2 text-sm transition-colors ${isDarkMode ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-gray-50 text-gray-700'}`}
                                    >
                                        <UserIcon className="w-4 h-4 text-blue-500" />
                                        Profile
                                    </Link>

                                    <button 
                                        onClick={handleLogout}
                                        className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-500 transition-colors ${isDarkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}
                                    >
                                        <LogOut className="w-4 h-4 text-red-500" />
                                        Logout
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* Dashboard Scrollable Body */}
                <main className="flex-1 overflow-y-auto p-8 space-y-6">
                    
                    <div className="flex justify-between items-center">
                        <h2 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Dashboard</h2>
                        <div className={`border px-4 py-2 rounded-xl text-xs font-medium shadow-sm flex items-center gap-2 cursor-pointer transition-colors ${isDarkMode ? 'bg-[#1e293b] border-gray-700 text-gray-300' : 'bg-white border-gray-200 text-gray-600'}`}>
                            <span>Last 30 Days</span>
                            <span>▼</span>
                        </div>
                    </div>

                    {/* KPI Cards Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-6 rounded-2xl shadow-sm">
                            <p className="text-sm font-medium text-violet-100">Transactions (30 days)</p>
                            <p className="text-2xl font-bold mt-1">{analytics?.kpi.total_transactions.toLocaleString() ?? "—"}</p>
                        </div>

                        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white p-6 rounded-2xl shadow-sm">
                            <p className="text-sm font-medium text-emerald-100">Approved</p>
                            <p className="text-2xl font-bold mt-1">{analytics?.kpi.approved_count.toLocaleString() ?? "—"}</p>
                        </div>

                        <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-6 rounded-2xl shadow-sm">
                            <p className="text-sm font-medium text-amber-100">Flagged + Blocked</p>
                            <p className="text-2xl font-bold mt-1">{analytics ? (analytics.kpi.flagged_count + analytics.kpi.blocked_count).toLocaleString() : "—"}</p>
                        </div>
                    </div>

                    {/* Charts Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className={`p-6 rounded-2xl border shadow-sm lg:col-span-2 transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
                            <h3 className={`text-base font-semibold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Daily Transaction Trend</h3>
                            <ResponsiveContainer width="100%" height={256}>
                                <BarChart data={trend} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#1f2937" : "#f3f4f6"} />
                                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: isDarkMode ? "#9ca3af" : "#6b7280" }} tickLine={false} axisLine={false} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: isDarkMode ? "#9ca3af" : "#6b7280" }} tickLine={false} axisLine={false} />
                                    <Tooltip contentStyle={{ backgroundColor: isDarkMode ? "#1e293b" : "#ffffff", borderColor: isDarkMode ? "#374151" : "#e5e7eb", borderRadius: 12, color: isDarkMode ? "#e5e7eb" : "#1f2937" }} />
                                    <Legend wrapperStyle={{ color: isDarkMode ? "#d1d5db" : "#4b5563", fontSize: 11 }} />
                                    <Bar dataKey="approved" name="Approved" stackId="transactions" fill="#10b981" />
                                    <Bar dataKey="flagged" name="Flagged" stackId="transactions" fill="#f59e0b" />
                                    <Bar dataKey="blocked" name="Blocked" stackId="transactions" fill="#ef4444" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        <div className={`p-6 rounded-2xl border shadow-sm transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
                            <h3 className={`text-base font-semibold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Risk Distribution</h3>
                            <ResponsiveContainer width="100%" height={256}>
                                <PieChart>
                                    <Pie data={analytics?.risk_distribution ?? []} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={88} paddingAngle={3}>
                                        {(analytics?.risk_distribution ?? []).map((risk, index) => <Cell key={`${risk.name}-${index}`} fill={risk.color} />)}
                                    </Pie>
                                    <Tooltip formatter={(value) => [`${value}%`, "Transactions"]} contentStyle={{ backgroundColor: isDarkMode ? "#1e293b" : "#ffffff", borderColor: isDarkMode ? "#374151" : "#e5e7eb", borderRadius: 12, color: isDarkMode ? "#e5e7eb" : "#1f2937" }} />
                                    <Legend wrapperStyle={{ color: isDarkMode ? "#d1d5db" : "#4b5563", fontSize: 11 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Recent Transactions Table */}
                    <div className={`rounded-2xl border shadow-sm overflow-hidden transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
                        <div className={`p-6 flex justify-between items-center border-b ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
                            <h3 className={`text-base font-semibold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Recent Transactions</h3>
                            <Link href="/transactions" className="text-sm font-medium text-blue-500 hover:underline flex items-center gap-1">
                                View all <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                        <table className="min-w-full divide-y divide-gray-100">
                            <thead className={`text-xs uppercase font-semibold ${isDarkMode ? 'bg-[#0f172a] text-gray-400 divide-gray-800' : 'bg-gray-50 text-gray-400 divide-gray-100'}`}>
                                <tr>
                                    <th className="px-6 py-3 text-left">Date</th>
                                    <th className="px-6 py-3 text-left">Category</th>
                                    <th className="px-6 py-3 text-left">Description</th>
                                    <th className="px-6 py-3 text-left">Amount</th>
                                    <th className="px-6 py-3 text-left">Status</th>
                                </tr>
                            </thead>
                            <tbody className={`divide-y text-sm ${isDarkMode ? 'divide-gray-800 text-gray-300' : 'divide-gray-100 text-gray-600'}`}>
                                {dashboardLoading ? (
                                    <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400">Loading transactions…</td></tr>
                                ) : dashboardError ? (
                                    <tr><td colSpan={5} className="px-6 py-8 text-center text-red-500">Dashboard data could not be loaded.</td></tr>
                                ) : transactions.length === 0 ? (
                                    <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400">No transactions in this period.</td></tr>
                                ) : transactions.slice(0, 5).map((tx) => (
                                    <tr key={tx.id} className={`transition-colors ${isDarkMode ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50/50'}`}>
                                        <td className="px-6 py-4">{new Date(tx.created_at).toLocaleDateString()}</td>
                                        <td className={`px-6 py-4 font-medium ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{tx.category}</td>
                                        <td className="px-6 py-4">{tx.merchant}</td>
                                        <td className={`px-6 py-4 font-semibold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{tx.currency} {tx.amount.toLocaleString()}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                tx.status === 'BLOCKED' ? 'bg-red-100 text-red-700' :
                                                tx.status === 'FLAGGED' ? 'bg-amber-100 text-amber-700' :
                                                'bg-emerald-100 text-emerald-700'
                                            }`}>
                                                {tx.status.charAt(0) + tx.status.slice(1).toLowerCase()}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                </main>
            </div>
        </div>
    );
}