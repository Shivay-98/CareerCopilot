'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

const NAV_ITEMS = [
  { href: '/dashboard',    label: 'Dashboard',   icon: '⌂' },
  { href: '/interviews',   label: 'Interviews',  icon: '💬' },
  { href: '/resumes',      label: 'Resumes',     icon: '📄' },
  { href: '/ats-scanner',  label: 'ATS Scanner', icon: '🔍' },
  { href: '/profile',      label: 'Profile',     icon: '👤' },
];

export function DashboardNav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="flex w-56 flex-col border-r border-slate-200 bg-white px-3 py-6">
      {/* Logo */}
      <div className="mb-8 px-3">
        <span className="text-base font-bold text-slate-900">InterviewCopilot</span>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map(({ href, label, icon }) => {
          const isActive = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span>{icon}</span>
              {label}
            </Link>
          );
        })}
      </nav>

      {/* User + logout */}
      <div className="border-t border-slate-100 pt-4">
        {user && (
          <p className="mb-2 truncate px-3 text-xs text-slate-400">{user.email}</p>
        )}
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors"
        >
          <span>↩</span> Log out
        </button>
      </div>
    </aside>
  );
}
