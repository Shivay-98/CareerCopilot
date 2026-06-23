import type { ReactNode } from 'react';
import { DashboardNav } from '@/components/dashboard/DashboardNav';

/**
 * This layout wraps every route under (dashboard): /dashboard, /resumes,
 * /interviews, /profile, /ats-scanner.
 *
 * It is a Server Component — the nav itself is a Client Component so it can
 * read pathname via usePathname() for active-link highlighting.
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <DashboardNav />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
