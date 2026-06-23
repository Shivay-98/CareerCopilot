'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { apiDeleteResume, apiActivateResume } from '@/lib/api/resumes';
import type { PublicResume } from '@/types/resume';

interface ResumeListProps {
  resumes: PublicResume[];
  onChanged: () => void; // triggers a re-fetch in the parent
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResumeList({ resumes, onChanged }: ResumeListProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function handleActivate(id: string) {
    setLoadingId(id);
    try { await apiActivateResume(id); onChanged(); }
    catch { /* parent will re-fetch */ }
    finally { setLoadingId(null); }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setLoadingId(id);
    try { await apiDeleteResume(id); onChanged(); }
    catch { /* parent will re-fetch */ }
    finally { setLoadingId(null); }
  }

  if (resumes.length === 0) {
    return <p className="text-sm text-slate-500">No resumes uploaded yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {resumes.map((r) => (
        <li
          key={r.id}
          className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-medium text-slate-900">
                {r.label ?? r.originalName}
              </span>
              {r.isActive && (
                <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                  Active
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              v{r.version} · {formatBytes(r.sizeBytes)} · {new Date(r.createdAt).toLocaleDateString()}
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            {!r.isActive && (
              <Button
                variant="secondary"
                onClick={() => handleActivate(r.id)}
                disabled={loadingId === r.id}
                className="text-xs"
              >
                Set active
              </Button>
            )}
            <a
              href={r.cloudinaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-50"
            >
              View
            </a>
            <Button
              variant="secondary"
              onClick={() => handleDelete(r.id, r.originalName)}
              disabled={loadingId === r.id}
              className="text-xs text-red-600 hover:text-red-700"
            >
              Delete
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
