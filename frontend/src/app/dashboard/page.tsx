'use client';

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation"; 
import { useSession, signOut } from "next-auth/react";
import { 
    ArrowRight,
    Moon,
    Sun,
    User as UserIcon,
    LogOut
} from "lucide-react";
import Navigation from "@/components/Navigation";

export default function AnalystDashboardLayout() {
    const router = useRouter();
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

    const [riskMetrics] = useState({
      totalScanned: 1250,
      totalVolume: 45200.00,
      flaggedCount: 15,
      blockedCount: 4,
    });

    const [transactions] = useState([
        { id: "TXN-9841", date: "6/21/2026", category: "Groceries", description: "Weekly grocery shopping", amount: 7500.00, status: "Flagged" },
        { id: "TXN-9842", date: "6/20/2026", category: "Freelance Work", description: "Client project payment", amount: 5000.00, status: "Approved" },
        { id: "TXN-9843", date: "6/18/2026", category: "Electronics", description: "Online store purchase", amount: 34000.00, status: "Blocked" },
    ]);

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
                            <p className="text-sm font-medium text-violet-100">Total Balance</p>
                            <p className="text-2xl font-bold mt-1">LKR {riskMetrics.totalVolume.toLocaleString()}</p>
                        </div>

                        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white p-6 rounded-2xl shadow-sm">
                            <p className="text-sm font-medium text-emerald-100">Period Income</p>
                            <p className="text-2xl font-bold mt-1">LKR 65,000.00</p>
                        </div>

                        <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-6 rounded-2xl shadow-sm">
                            <p className="text-sm font-medium text-amber-100">Period Expense</p>
                            <p className="text-2xl font-bold mt-1">LKR 12,500.00</p>
                        </div>
                    </div>

                    {/* Charts Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className={`p-6 rounded-2xl border shadow-sm lg:col-span-2 transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
                            <h3 className={`text-base font-semibold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Monthly Overview</h3>
                            <div className={`h-64 flex items-center justify-center rounded-xl border border-dashed text-sm ${isDarkMode ? 'bg-[#0f172a] border-gray-700 text-gray-500' : 'bg-gray-50 border-gray-200 text-gray-400'}`}>
                                [Bar Chart Component Goes Here]
                            </div>
                        </div>

                        <div className={`p-6 rounded-2xl border shadow-sm transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
                            <h3 className={`text-base font-semibold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Expense Breakdown</h3>
                            <div className={`h-64 flex items-center justify-center rounded-xl border border-dashed text-sm ${isDarkMode ? 'bg-[#0f172a] border-gray-700 text-gray-500' : 'bg-gray-50 border-gray-200 text-gray-400'}`}>
                                [Pie Chart Component Goes Here]
                            </div>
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
                                {transactions.map((tx, idx) => (
                                    <tr key={idx} className={`transition-colors ${isDarkMode ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50/50'}`}>
                                        <td className="px-6 py-4">{tx.date}</td>
                                        <td className={`px-6 py-4 font-medium ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{tx.category}</td>
                                        <td className="px-6 py-4">{tx.description}</td>
                                        <td className={`px-6 py-4 font-semibold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>LKR {tx.amount.toLocaleString()}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                tx.status === 'Blocked' ? 'bg-red-100 text-red-700' :
                                                tx.status === 'Flagged' ? 'bg-amber-100 text-amber-700' : 
                                                'bg-emerald-100 text-emerald-700'
                                            }`}>
                                                {tx.status}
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