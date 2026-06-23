'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiSubmitAnswer, apiCompleteInterview } from '@/lib/api/interviews';
import { Button } from '@/components/ui/Button';
import type { PublicInterviewWithQuestions, PublicQuestion } from '@/types/interview';

const CATEGORY_LABEL: Record<string, string> = {
  technical:    'Technical',
  behavioral:   'Behavioral',
  situational:  'Situational',
};

const CATEGORY_COLOUR: Record<string, string> = {
  technical:   'bg-blue-50 text-blue-700',
  behavioral:  'bg-purple-50 text-purple-700',
  situational: 'bg-amber-50 text-amber-700',
};

interface InterviewSessionProps {
  initial: PublicInterviewWithQuestions;
}

export function InterviewSession({ initial }: InterviewSessionProps) {
  const router = useRouter();
  const [questions, setQuestions] = useState<PublicQuestion[]>(initial.questions);
  const [currentIndex, setCurrentIndex] = useState(
    // Start on the first unanswered question
    initial.questions.findIndex((q) => q.answer === null) === -1
      ? 0
      : initial.questions.findIndex((q) => q.answer === null)
  );
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = questions[currentIndex];
  const allAnswered = questions.every((q) => q.answer !== null);
  const answeredCount = questions.filter((q) => q.answer !== null).length;

  async function handleSubmit() {
    if (!answer.trim() || !current || current.answer !== null) return;
    setSubmitting(true);
    setError(null);
    try {
      const evaluated = await apiSubmitAnswer(initial.id, currentIndex, answer.trim());
      setQuestions((prev) => prev.map((q, i) => (i === currentIndex ? evaluated : q)));
      setAnswer('');
      // Auto-advance to next unanswered question
      const nextUnanswered = questions.findIndex((q, i) => i > currentIndex && q.answer === null);
      if (nextUnanswered !== -1) setCurrentIndex(nextUnanswered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete() {
    setCompleting(true);
    setError(null);
    try {
      await apiCompleteInterview(initial.id);
      router.push(`/interviews/${initial.id}/results`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete session');
      setCompleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {initial.company} · {initial.role}
          </h1>
          <p className="text-sm text-slate-500">
            {answeredCount} of {questions.length} answered
          </p>
        </div>
        {allAnswered && (
          <Button onClick={handleComplete} disabled={completing}>
            {completing ? 'Finishing…' : 'Finish & see results'}
          </Button>
        )}
      </div>

      {/* Question nav pills */}
      <div className="mb-6 flex gap-2">
        {questions.map((q, i) => (
          <button
            key={i}
            onClick={() => setCurrentIndex(i)}
            className={`h-8 w-8 rounded-full text-sm font-medium transition-colors ${
              i === currentIndex
                ? 'bg-slate-900 text-white'
                : q.answer !== null
                ? 'bg-green-100 text-green-700'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {/* Current question */}
      {current && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-3 flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${CATEGORY_COLOUR[current.category]}`}
            >
              {CATEGORY_LABEL[current.category]}
            </span>
            <span className="text-xs text-slate-400">Question {currentIndex + 1}</span>
          </div>

          <p className="mb-5 text-base font-medium text-slate-900">{current.text}</p>

          {/* Unanswered — show input */}
          {current.answer === null ? (
            <>
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer here…"
                rows={6}
                maxLength={4000}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <div className="mt-1 flex justify-between">
                <span className="text-xs text-slate-400">{answer.length} / 4000</span>
              </div>
              {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
              <Button
                onClick={handleSubmit}
                disabled={submitting || answer.trim().length < 10}
                className="mt-4 w-full"
              >
                {submitting ? 'Evaluating…' : 'Submit answer'}
              </Button>
            </>
          ) : (
            /* Answered — show answer + evaluation */
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="mb-1 text-xs font-medium text-slate-500">Your answer</p>
                <p className="whitespace-pre-wrap text-sm text-slate-800">{current.answer}</p>
              </div>

              {current.evaluation && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl font-bold text-slate-900">
                      {current.evaluation.score}
                      <span className="text-base font-normal text-slate-400">/10</span>
                    </span>
                    <p className="text-sm text-slate-600">{current.evaluation.feedback}</p>
                  </div>

                  {current.evaluation.strengths.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs font-medium text-green-700">Strengths</p>
                      <ul className="space-y-1">
                        {current.evaluation.strengths.map((s, i) => (
                          <li key={i} className="flex gap-2 text-sm text-slate-700">
                            <span className="text-green-500">✓</span> {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {current.evaluation.improvements.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs font-medium text-amber-700">Improvements</p>
                      <ul className="space-y-1">
                        {current.evaluation.improvements.map((s, i) => (
                          <li key={i} className="flex gap-2 text-sm text-slate-700">
                            <span className="text-amber-500">→</span> {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
