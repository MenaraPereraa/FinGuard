'use client';

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { User, Moon, Sun, ShieldAlert, Trash2, Edit3, LogOut, User as UserIcon } from "lucide-react";
import Navigation from "@/components/Navigation";
import { showToast } from "nextjs-toast-notify";

interface Profile {
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  created_at: string;
}

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currency, setCurrency] = useState("Sri Lankan Rupee (Rs)");
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Edit Profile States
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const role = (profile?.role || session?.user?.role || "ANALYST") as any;

  // ඩේටාබේස් එකෙන් එන first_name සහ last_name එකතු කර නම සැකසීම
  useEffect(() => {
    if (profile) {
      const dbFullName = `${profile.first_name || ""} ${profile.last_name || ""}`.trim();
      setName(dbFullName || session?.user?.name || "John Doe");
      setEmail(profile.email || session?.user?.email || "");
    } else if (session?.user) {
      setName(session.user.name || "John Doe");
      setEmail(session.user.email || "");
    }
  }, [profile, session]);

  const nameParts = name.trim().split(" ");
  const firstName = nameParts[0] || "User";
  const lastName = nameParts.slice(1).join(" ") || "";

  const getInitials = (fname: string, lname: string) => {
    const firstInitial = fname ? fname.charAt(0) : "";
    const lastInitial = lname ? lname.charAt(0) : "";
    return `${firstInitial}${lastInitial}`.toUpperCase() || "U";
  };

  const fetchProfile = async () => {
    if (!session?.user?.email) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/profile?email=${encodeURIComponent(session.user.email)}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) throw new Error("Failed to fetch profile");

      const data: Profile = await res.json();
      setProfile(data);
    } catch (err) {
      console.error("Error fetching profile:", err);
      setError("Couldn't load your profile from the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === "authenticated" && session?.user?.email) {
      fetchProfile();
    } else if (status === "unauthenticated") {
      window.location.href = "/auth/signin";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSaveProfile = async () => {
    try {
      const parts = name.trim().split(" ");
      const fName = parts[0] || "";
      const lName = parts.slice(1).join(" ") || "";
      const fullName = `${fName} ${lName}`.trim();

      const res = await fetch("/api/profile/edit", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fullName }),
      });

      if (res.ok) {
        // Update local profile state immediately — no refetch needed
        setProfile((prev) => prev ? { ...prev, first_name: fName, last_name: lName } : null);
        setName(fullName);
        setIsEditing(false);
        showToast.success("Profile updated successfully!", { duration: 3000, position: "top-right" });
      } else {
        showToast.error("Failed to update profile", { duration: 3000, position: "top-right" });
      }
    } catch (err) {
      console.error("Edit profile error:", err);
      showToast.error("Failed to update profile", { duration: 3000, position: "top-right" });
    }
  };

  const handleCurrencyChange = async (newCurrency: string) => {
    setCurrency(newCurrency);
    try {
      const res = await fetch("/api/profile/change-currency", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currency: newCurrency }),
      });
      if (res.ok) {
        localStorage.setItem("preferredCurrency", newCurrency);
        showToast.success("Currency updated successfully!", { duration: 3000, position: "top-right" });
      }
    } catch (err) {
      console.error("Currency error:", err);
    }
  };

  const handleThemeToggle = async () => {
    const nextTheme = !isDarkMode;
    setIsDarkMode(nextTheme);
    localStorage.setItem("isDarkMode", String(nextTheme));
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Are you sure you want to delete your FinGuard account? This action is permanent.")) return;
    try {
      const res = await fetch("/api/profile/delete", { method: "DELETE" });
      if (res.ok) {
        window.location.href = "/auth/signin";
      }
    } catch (err) {
      console.error("Delete account error:", err);
    }
  };

  const handleResetData = async () => {
    if (!confirm("Are you sure you want to reset all data?")) return;
    try {
      const res = await fetch("/api/profile/reset", { method: "POST" });
      if (res.ok) {
        showToast.success("Data reset successfully!", { duration: 3000, position: "top-right" });
      }
    } catch (err) {
      console.error("Reset error:", err);
    }
  };

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/auth/signin" });
  };

  return (
    <div className={`flex h-screen font-sans transition-colors duration-300 ${isDarkMode ? 'bg-[#0b1120] text-gray-100' : 'bg-[#F8FAFC] text-gray-900'}`}>
      <aside className="hidden md:flex">
        <Navigation role={role} isDarkMode={isDarkMode} />
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className={`h-16 border-b flex items-center justify-between px-8 z-20 transition-colors duration-300 ${isDarkMode ? 'bg-[#0f172a] border-gray-800 text-white' : 'bg-white border-gray-200 text-gray-700'}`}>
          <h1 className="text-sm font-semibold">Profile</h1>

          <div className="flex items-center gap-4">
            <button
              onClick={handleThemeToggle}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition shadow-sm ${isDarkMode ? 'bg-gray-800 border-gray-700 text-amber-400 hover:bg-gray-700' : 'bg-gray-50 border-gray-100 text-gray-600 hover:bg-gray-100'}`}
              title="Toggle Theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-xs shadow-inner hover:bg-blue-700 transition focus:outline-none"
              >
                {getInitials(firstName, lastName)}
              </button>

              {profileOpen && (
                <div className={`absolute right-0 mt-2 w-48 rounded-xl shadow-lg border py-1 z-50 ${isDarkMode ? 'bg-[#1e293b] border-gray-700 text-gray-200' : 'bg-white border-gray-100 text-gray-800'}`}>
                  <div className="px-4 py-2 border-b border-gray-500/10">
                    <p className="text-xs font-semibold">{name}</p>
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

        <main className="flex-1 overflow-y-auto p-8 space-y-6">
          <div>
            <h2 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Profile & Settings</h2>
            <p className="text-sm text-gray-500 mt-1">Manage your account settings and preferences.</p>
          </div>

          <div className={`p-6 rounded-2xl border shadow-sm transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
              <h3 className={`text-base font-semibold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Personal Information</h3>
              {!isEditing && (
                <button
                  onClick={() => setIsEditing(true)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium border flex items-center gap-2 transition ${isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'}`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm outline-none transition ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200 text-gray-900'}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>Email</label>
                  <input
                    type="email"
                    value={email}
                    disabled
                    className={`w-full px-3 py-2 rounded-xl border text-sm outline-none opacity-60 cursor-not-allowed ${isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-gray-100 border-gray-200 text-gray-500'}`}
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setIsEditing(false)}
                    className={`px-4 py-2 rounded-xl text-xs font-medium border transition ${isDarkMode ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-gray-200 text-gray-600 hover:bg-gray-100'}`}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveProfile}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition shadow-sm"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold ${isDarkMode ? 'bg-blue-900/50 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                    <User className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className={`font-semibold text-base ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{name}</h4>
                    <p className="text-sm text-gray-500">{email}</p>
                  </div>
                </div>
                <div className={`mt-6 pt-4 border-t text-xs text-gray-400 ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
                  Member since June 2025
                </div>
              </div>
            )}
          </div>

          <div className={`p-6 rounded-2xl border shadow-sm space-y-6 transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-gray-800' : 'bg-white border-gray-200'}`}>
            <h3 className={`text-base font-semibold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>App Settings</h3>

            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>Preferred Currency</p>
                <p className="text-xs text-gray-500">Choose the currency for displaying amounts</p>
              </div>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-sm outline-none transition ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200 text-gray-800'}`}
              >
                <option value="Sri Lankan Rupee (Rs)">Sri Lankan Rupee (Rs)</option>
                <option value="US Dollar ($)">US Dollar ($)</option>
                <option value="Euro (€)">Euro (€)</option>
              </select>
            </div>

            <div className={`pt-4 border-t flex items-center justify-between ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
              <div>
                <p className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>Dark Mode</p>
                <p className="text-xs text-gray-500">Switch between light and dark themes</p>
              </div>
              <button
                onClick={handleThemeToggle}
                className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-300 ${isDarkMode ? 'bg-blue-600' : 'bg-gray-300'}`}
              >
                <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${isDarkMode ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

          <div className={`p-6 rounded-2xl border border-red-200 shadow-sm space-y-6 transition-colors duration-300 ${isDarkMode ? 'bg-[#1e293b] border-red-900/50' : 'bg-white'}`}>
            <div>
              <h3 className="text-base font-semibold text-red-600 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" /> Danger Zone
              </h3>
              <p className="text-xs text-gray-500 mt-1">These actions are irreversible. Please be certain before proceeding.</p>
            </div>

            <div className={`flex items-center justify-between pt-4 border-t ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
              <div>
                <p className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>Reset All Data</p>
                <p className="text-xs text-gray-500">Clear all your financial data and start fresh</p>
              </div>
              <button onClick={handleResetData} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition shadow-sm">
                Reset Data
              </button>
            </div>

            <div className={`flex items-center justify-between pt-4 border-t ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
              <div>
                <p className={`text-sm font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>Delete Account</p>
                <p className="text-xs text-gray-500">Permanently delete your account and all associated data</p>
              </div>
              <button onClick={handleDeleteAccount} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition shadow-sm flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" /> Delete Account
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}