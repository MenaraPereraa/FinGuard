'use client';

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { LogOut, Moon, Sun, User as UserIcon } from "lucide-react";
import { getInitials } from "@/lib/user";

interface AdminHeaderActionsProps {
  isDarkMode: boolean;
  setIsDarkMode: (value: boolean | ((previous: boolean) => boolean)) => void;
}

export default function AdminHeaderActions({ isDarkMode, setIsDarkMode }: AdminHeaderActionsProps) {
  const { data: session } = useSession();
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fullName = session?.user?.name || "Admin";
  const email = session?.user?.email || "";
  const initials = getInitials(session?.user?.first_name, session?.user?.last_name, session?.user?.name, session?.user?.email);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setIsDarkMode(value => !value)}
        aria-label="Toggle theme"
        className={`w-9 h-9 rounded-full border flex items-center justify-center ${isDarkMode ? "bg-gray-800 border-gray-700 text-amber-400" : "bg-gray-50 border-gray-100 text-gray-600"}`}
      >
        {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setProfileOpen(value => !value)}
          aria-label="Open profile menu"
          className="w-9 h-9 rounded-full bg-blue-600 text-white text-xs font-bold tracking-wider flex items-center justify-center hover:bg-blue-700 transition"
        >
          {initials}
        </button>
        {profileOpen && (
          <div className={`absolute right-0 mt-2 w-48 rounded-xl shadow-lg border py-1 z-50 ${isDarkMode ? "bg-[#1e293b] border-gray-700 text-gray-200" : "bg-white border-gray-100 text-gray-800"}`}>
            <div className={`px-4 py-2 border-b ${isDarkMode ? "border-gray-700" : "border-gray-100"}`}>
              <p className="text-xs font-semibold">{fullName}</p>
              <p className="text-[11px] text-gray-400 truncate">{email}</p>
            </div>
            <Link href="/profile" onClick={() => setProfileOpen(false)} className={`flex items-center gap-2.5 px-4 py-2 text-sm transition ${isDarkMode ? "hover:bg-gray-800 text-gray-300" : "hover:bg-gray-50 text-gray-700"}`}>
              <UserIcon className="w-4 h-4 text-blue-500" /> Profile
            </Link>
            <button onClick={() => signOut({ callbackUrl: "/auth/signin" })} className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-500 transition ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-50"}`}>
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
