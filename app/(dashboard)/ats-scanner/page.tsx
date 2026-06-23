'use client';

import { useEffect, useState } from 'react';
import { apiListResumes } from '@/lib/api/resumes';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import type { PublicResume } from '@/types/resume';
import type { ATSResult } from '@/types/ats';

async function runScan(resumeId: string | undefined, jobDescription: string): Promise<ATSResult> {
  const res = await fetch('/api/ats-scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ resumeId, jobDescription }),
  });
  const data = await res.json() as { success: boolean; data?: ATSResult; error?: { message: string } };
  if (!res.ok || !data.success || !data.data) {
    throw new Error(data.error?.message ?? 'Scan failed');
  }
  return data.data;
}

function ScoreMeter({ score }: { score: number }) {
  const color = score >= 70 ? 'bg-green-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500';
  const textColor = score >= 70 ? 'text-green-700' : score >= 50 ? 'text-amber-700' : 'text-red-700';
  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between">
        <span className={`text-5xl font-bold ${textColor}`}>{score}</span>
        <span className="text-slate-400 mb-1">/100</span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <p className="text-xs text-slate-500">ATS compatibility score</p>
    </div>
  );
}

export default function ATSScannerPage() {
  const [resumes, setResumes] = useState<PublicResume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [jobDescription, setJobDescription] = useState('');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ATSResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiListResumes().then((list) => {
      setResumes(list);
      const active = list.find((r) => r.isActive);
      if (active) setSelectedResumeId(active.id);
    }).catch(() => {});
  }, []);

  async function handleScan() {
    if (!jobDescription.trim()) return;
    setScanning(true);
    setError(null);
    setResult(null);
    try {
      const data = await runScan(selectedResumeId || undefined, jobDescription);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-1 text-2xl font-semibold text-slate-900">ATS Scanner</h1>
      <p className="mb-8 text-sm text-slate-500">
        Paste a job description to see how well your resume matches — and exactly what to fix.
      </p>

      {/* Input panel */}
      <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        {resumes.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="resume-select">Resume</Label>
            <select
              id="resume-select"
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label ?? r.originalName} — v{r.version}{r.isActive ? ' (active)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="jd">Job description</Label>
          <textarea
            id="jd"
            rows={10}
            maxLength={5000}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the full job description here…"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <p className="text-right text-xs text-slate-400">{jobDescription.length} / 5000</p>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button
          onClick={handleScan}
          disabled={scanning || jobDescription.trim().length < 50 || resumes.length === 0}
          className="w-full"
        >
          {scanning ? 'Analysing… (a few seconds)' : 'Run ATS scan'}
        </Button>
      </div>

      {/* Results panel */}
      {result && (
        <div className="space-y-6">
          {/* Score */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <ScoreMeter score={result.overallScore} />
            <p className="mt-4 text-sm text-slate-600">{result.summary}</p>
          </div>

          {/* Keywords found */}
          {result.keywordsFound.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-3 text-sm font-semibold text-green-700">
                ✓ Keywords matched ({result.keywordsFound.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {result.keywordsFound.map((kw, i) => (
                  <span key={i} className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Keywords missing */}
          {result.keywordsMissing.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-3 text-sm font-semibold text-red-700">
                ✕ Missing keywords ({result.keywordsMissing.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {result.keywordsMissing.map((kw, i) => (
                  <span key={i} className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Suggestions */}
          {result.suggestions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-3 text-sm font-semibold text-slate-800">Suggestions</h2>
              <ul className="space-y-2">
                {result.suggestions.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm text-slate-700">
                    <span className="mt-0.5 shrink-0 text-amber-500">→</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
