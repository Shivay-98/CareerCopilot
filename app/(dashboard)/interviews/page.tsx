'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiListInterviews } from '@/lib/api/interviews';
import type { PublicInterview } from '@/types/interview';

function StatusBadge({ status }: { status: string }) {
  return status === 'completed' ? (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
      Completed
    </span>
  ) : (
    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
      In progress
    </span>
  );
}

export default function InterviewsPage() {
  const [interviews, setInterviews] = useState<PublicInterview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiListInterviews()
      .then(setInterviews)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Interview Sessions</h1>
        <Link
          href="/interviews/new"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          New interview
        </Link>
      </div>

      {loading && <p className="text-sm text-slate-500">Loading…</p>}

      {!loading && interviews.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <p className="text-slate-500">No sessions yet.</p>
          <Link href="/interviews/new" className="mt-3 inline-block text-sm font-medium underline">
            Start your first interview
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {interviews.map((iv) => (
          <Link
            key={iv.id}
            href={iv.status === 'completed' ? `/interviews/${iv.id}/results` : `/interviews/${iv.id}`}
            className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900">
                  {iv.company} · {iv.role}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {new Date(iv.createdAt).toLocaleDateString()} ·{' '}
                  {iv.answeredCount}/{iv.totalQuestions} answered
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {iv.overallScore !== null && (
                  <span className="text-sm font-semibold text-slate-900">
                    {iv.overallScore}/10
                  </span>
                )}
                <StatusBadge status={iv.status} />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
