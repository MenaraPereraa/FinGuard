'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  Receipt,
  AlertTriangle,
  BarChart3,
  SlidersHorizontal,
  Users,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';

type Role = 'ANALYST' | 'ADMIN';

type NavItem = {
  name: string;
  href: string;
  icon: React.ForwardRefExoticComponent<React.SVGProps<SVGSVGElement>>;
  roles: Role[];
};

const navigation: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Transactions', href: '/transactions', icon: Receipt, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Alerts', href: '/alerts', icon: AlertTriangle, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Analytics', href: '/analytics', icon: BarChart3, roles: ['ANALYST', 'ADMIN'] },
  { name: 'Rules & thresholds', href: '/admin/rules', icon: SlidersHorizontal, roles: ['ADMIN'] },
  { name: 'User management', href: '/admin/users', icon: Users, roles: ['ADMIN'] },
  { name: 'Audit log', href: '/admin/audit-log', icon: ClipboardList, roles: ['ADMIN'] },
];

export default function Navigation({ role, isDarkMode }: { role: Role; isDarkMode: boolean }) {
  const pathname = usePathname();
  const visibleItems = navigation.filter((item) => item.roles.includes(role));
  const generalItems = visibleItems.filter((item) => !item.href.startsWith('/admin'));
  const adminItems = visibleItems.filter((item) => item.href.startsWith('/admin'));

  const renderItem = (item: NavItem) => {
    const isActive = pathname === item.href;
    return (
      <Link
        key={item.name}
        href={item.href}
        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-all ${
          isActive
            ? isDarkMode 
              ? 'bg-blue-600/20 text-blue-400 shadow-sm' 
              : 'bg-blue-50 text-blue-600 shadow-sm'
            : isDarkMode 
              ? 'text-gray-400 hover:bg-gray-800 hover:text-gray-200' 
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        }`}
      >
        <item.icon
          className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-blue-500' : 'text-gray-400'}`}
          strokeWidth={1.75}
        />
        {item.name}
      </Link>
    );
  };

  return (
    <div className={`flex h-full w-64 flex-col border-r transition-colors duration-300 ${isDarkMode ? 'bg-[#0f172a] border-gray-800 text-gray-200' : 'bg-white border-gray-200 text-gray-900'}`}>
      {/* Logo Area */}
      <Link href="/dashboard" className={`flex items-center gap-3 px-6 h-16 border-b ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
        <div className="bg-blue-600 p-2 rounded-xl text-white shadow-sm flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <span className={`text-[16px] font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Finance Tracker</span>
      </Link>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {generalItems.map(renderItem)}

        {adminItems.length > 0 && (
          <>
            <div className="mt-6 mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400">Admin Controls</div>
            {adminItems.map(renderItem)}
          </>
        )}
      </nav>
    </div>
  );
}