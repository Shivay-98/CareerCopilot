'use client';

import { useCallback, useEffect, useState } from 'react';
import { ResumeUploadForm } from '@/components/resumes/ResumeUploadForm';
import { ResumeList } from '@/components/resumes/ResumeList';
import { apiListResumes } from '@/lib/api/resumes';
import type { PublicResume } from '@/types/resume';

export default function ResumesPage() {
  const [resumes, setResumes] = useState<PublicResume[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchResumes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResumes(await apiListResumes());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resumes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchResumes(); }, [fetchResumes]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-semibold text-slate-900">Your Resumes</h1>
      <p className="mb-8 text-sm text-slate-500">
        Upload up to 10 PDF versions. The active resume is used when you start a new interview.
      </p>

      <section className="mb-10 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-base font-medium text-slate-800">Upload new resume</h2>
        <ResumeUploadForm
          onUploaded={(r) => setResumes((prev) => [r, ...prev])}
        />
      </section>

      <section>
        <h2 className="mb-4 text-base font-medium text-slate-800">All versions</h2>
        {loading && <p className="text-sm text-slate-500">Loading…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!loading && !error && (
          <ResumeList resumes={resumes} onChanged={fetchResumes} />
        )}
      </section>
    </div>
  );
}
