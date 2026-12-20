'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import { getInitials } from '@/lib/user';
import {
  LayoutDashboard,
  Receipt,
  AlertTriangle,
  BarChart3,
  SlidersHorizontal,
  ShieldCheck,
  Users,
  Gauge,
  ScrollText,
  Ban,
  LogOut,
} from 'lucide-react';

type Role = 'ANALYST' | 'ADMIN';

type NavItem = {
  name: string;
  href: string;
  icon: React.ForwardRefExoticComponent<React.SVGProps<SVGSVGElement>>;
  roles: Role[];
};

const operationsNavigation: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Transactions', href: '/transactions', icon: Receipt, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Alerts', href: '/alerts', icon: AlertTriangle, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Analytics', href: '/analytics', icon: BarChart3, roles: ['ANALYST', 'ADMIN'] },
];

const administrationNavigation: NavItem[] = [
  { name: 'Admin Overview', href: '/admin', icon: Gauge, roles: ['ADMIN'] },
  { name: 'User & Role Management', href: '/admin/users', icon: Users, roles: ['ADMIN'] },
  { name: 'Fraud Rules Engine', href: '/admin/rules', icon: SlidersHorizontal, roles: ['ADMIN'] },
  { name: 'Blacklist Management', href: '/admin/blacklist', icon: Ban, roles: ['ADMIN'] },
  { name: 'System Audit Logs', href: '/admin/audit', icon: ScrollText, roles: ['ADMIN'] },
];

export default function Navigation({ role, isDarkMode }: { role: Role; isDarkMode: boolean }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const initials = getInitials(session?.user?.first_name, session?.user?.last_name, session?.user?.name, session?.user?.email);
  const renderItem = (item: NavItem) => {
    const isActive = item.href === '/admin'
      ? pathname === '/admin'
      : pathname === item.href;
    return (
      <Link
        key={item.name}
        href={item.href}
        className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
          isActive
            ? isDarkMode 
            ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20 shadow-[0_0_18px_rgba(59,130,246,0.08)]' 
              : 'bg-blue-50 text-blue-600 border border-blue-100 shadow-sm'
            : isDarkMode 
              ? 'text-gray-400 hover:bg-gray-800 hover:text-gray-200' 
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        }`}
      >
        {isActive && <span className="absolute left-0 h-5 w-1 rounded-r-full bg-blue-500" />}
        <item.icon
          className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-blue-500' : 'text-gray-400'}`}
          strokeWidth={1.75}
        />
        {item.name}
      </Link>
    );
  };

  return (
    <div className={`flex h-full w-[260px] flex-col border-r transition-colors duration-300 ${isDarkMode ? 'bg-[#0f172a] border-gray-800 text-gray-200' : 'bg-white border-gray-200 text-gray-900'}`}>
      {/* Logo Area */}
      <Link href={role === 'ADMIN' ? '/admin' : '/dashboard'} className={`flex h-[72px] items-center gap-3 border-b px-5 ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-[0_8px_22px_rgba(37,99,235,0.28)]">
          <ShieldCheck className="h-5 w-5" strokeWidth={2.25} />
        </div>
        <div>
          <p className={`text-[15px] font-bold leading-tight tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>FinGuard</p>
          <p className="mt-1 text-sm font-medium text-gray-400">Fraud &amp; Risk Engine</p>
        </div>
      </Link>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {role === 'ADMIN' && (
          <>
            <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400">System Administration</div>
            {administrationNavigation.map(renderItem)}
          </>
        )}
        {role === 'ANALYST' && (
          <>
            <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400">Operations</div>
            {operationsNavigation.map(renderItem)}
          </>
        )}
      </nav>
      <div className={`border-t p-3 ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
        <div className={`rounded-2xl border p-3 ${isDarkMode ? 'border-gray-800 bg-[#162033]' : 'border-gray-100 bg-gray-50/80'}`}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold tracking-wider text-white">{initials}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold">{session?.user?.name || 'User'}</p>
              <p className="mt-0.5 truncate text-sm text-gray-400">{session?.user?.email || ''}</p>
            </div>
            <button type="button" aria-label="Sign out" onClick={() => signOut({ callbackUrl: '/auth/signin' })} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${isDarkMode ? 'text-red-400 hover:bg-red-500/10' : 'text-red-500 hover:bg-red-50'}`}>
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[9px] font-bold ${role === 'ADMIN' ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'}`}>{role}</span>
        </div>
      </div>
    </div>
  );
}