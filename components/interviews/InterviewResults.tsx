'use client';

import Link from 'next/link';
import type { PublicInterviewWithQuestions } from '@/types/interview';

const CATEGORY_COLOUR: Record<string, string> = {
  technical:   'bg-blue-50 text-blue-700',
  behavioral:  'bg-purple-50 text-purple-700',
  situational: 'bg-amber-50 text-amber-700',
};

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 8 ? 'text-green-600' :
    score >= 6 ? 'text-amber-600' :
                 'text-red-600';
  return (
    <span className={`text-2xl font-bold ${color}`}>
      {score}<span className="text-base font-normal text-slate-400">/10</span>
    </span>
  );
}

interface ResultsProps {
  interview: PublicInterviewWithQuestions;
}

export function InterviewResults({ interview }: ResultsProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      {/* Summary card */}
      <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              {interview.company} · {interview.role}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {new Date(interview.createdAt).toLocaleDateString('en-US', {
                year: 'numeric', month: 'long', day: 'numeric',
              })}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 mb-1">Overall score</p>
            {interview.overallScore !== null && (
              <ScoreBadge score={interview.overallScore} />
            )}
          </div>
        </div>
      </div>

      {/* Per-question breakdown */}
      <h2 className="mb-4 text-base font-medium text-slate-800">Question-by-question breakdown</h2>
      <div className="space-y-4">
        {interview.questions.map((q, i) => (
          <div key={i} className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-medium text-slate-400">Q{i + 1}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLOUR[q.category]}`}>
                {q.category}
              </span>
              {q.evaluation && (
                <span className="ml-auto">
                  <ScoreBadge score={q.evaluation.score} />
                </span>
              )}
            </div>

            <p className="mb-3 text-sm font-medium text-slate-900">{q.text}</p>

            {q.answer ? (
              <>
                <div className="rounded-md bg-slate-50 p-3 mb-3">
                  <p className="text-xs font-medium text-slate-500 mb-1">Your answer</p>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{q.answer}</p>
                </div>

                {q.evaluation && (
                  <div className="space-y-2">
                    <p className="text-sm text-slate-600">{q.evaluation.feedback}</p>

                    {q.evaluation.strengths.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-green-700 mb-1">Strengths</p>
                        <ul className="space-y-0.5">
                          {q.evaluation.strengths.map((s, j) => (
                            <li key={j} className="flex gap-2 text-sm text-slate-700">
                              <span className="text-green-500 shrink-0">✓</span> {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {q.evaluation.improvements.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-amber-700 mb-1">Improvements</p>
                        <ul className="space-y-0.5">
                          {q.evaluation.improvements.map((s, j) => (
                            <li key={j} className="flex gap-2 text-sm text-slate-700">
                              <span className="text-amber-500 shrink-0">→</span> {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-400 italic">Not answered</p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-8 flex gap-3">
        <Link
          href="/interviews/new"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Start new interview
        </Link>
        <Link
          href="/interviews"
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900"
        >
          All sessions
        </Link>
      </div>
    </div>
  );
}
