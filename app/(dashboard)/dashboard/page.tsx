'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { apiListInterviews } from '@/lib/api/interviews';
import type { PublicInterview } from '@/types/interview';

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [interviews, setInterviews] = useState<PublicInterview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiListInterviews()
      .then(setInterviews)
      .finally(() => setLoading(false));
  }, []);

  const completed  = interviews.filter((i) => i.status === 'completed');
  const inProgress = interviews.filter((i) => i.status === 'in_progress');
  const avgScore   = completed.length
    ? (
        completed.reduce((s, i) => s + (i.overallScore ?? 0), 0) / completed.length
      ).toFixed(1)
    : '—';

  const recent = interviews.slice(0, 5);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-1 text-2xl font-bold text-slate-900">
        Welcome back{user ? `, ${user.name.split(' ')[0]}` : ''}
      </h1>
      <p className="mb-8 text-sm text-slate-500">Here&apos;s how your prep is going.</p>

      {/* Stats */}
      <div className="mb-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Sessions completed" value={completed.length} />
        <StatCard label="In progress"        value={inProgress.length} />
        <StatCard label="Avg. score"         value={avgScore !== '—' ? `${avgScore}/10` : '—'} />
        <StatCard label="Total sessions"     value={interviews.length} />
      </div>

      {/* Quick actions */}
      <div className="mb-10 flex flex-wrap gap-3">
        <Link
          href="/interviews/new"
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white"
        >
          + New interview
        </Link>
        <Link
          href="/ats-scanner"
          className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-900"
        >
          Scan resume (ATS)
        </Link>
        <Link
          href="/resumes"
          className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-900"
        >
          Manage resumes
        </Link>
      </div>

      {/* Recent sessions */}
      <h2 className="mb-4 text-base font-semibold text-slate-800">Recent sessions</h2>

      {loading && <p className="text-sm text-slate-400">Loading…</p>}

      {!loading && recent.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center">
          <p className="text-slate-500">No interview sessions yet.</p>
          <Link href="/interviews/new" className="mt-2 inline-block text-sm font-medium underline">
            Start your first one
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {recent.map((iv) => (
          <Link
            key={iv.id}
            href={iv.status === 'completed' ? `/interviews/${iv.id}/results` : `/interviews/${iv.id}`}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 hover:border-slate-300 transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">
                {iv.company} · {iv.role}
              </p>
              <p className="text-xs text-slate-400">
                {new Date(iv.createdAt).toLocaleDateString()} · {iv.answeredCount}/{iv.totalQuestions} answered
              </p>
            </div>
            <div className="flex items-center gap-3">
              {iv.overallScore !== null && (
                <span className="text-sm font-semibold text-slate-700">{iv.overallScore}/10</span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  iv.status === 'completed'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-blue-100 text-blue-700'
                }`}
              >
                {iv.status === 'completed' ? 'Done' : 'In progress'}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
