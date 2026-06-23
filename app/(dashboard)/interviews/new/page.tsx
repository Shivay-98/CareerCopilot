import type { Metadata } from 'next';
import { NewInterviewForm } from '@/components/interviews/NewInterviewForm';

export const metadata: Metadata = { title: 'New Interview — InterviewCopilot' };

export default function NewInterviewPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="mb-2 text-2xl font-semibold text-slate-900">Start a new interview</h1>
      <p className="mb-8 text-sm text-slate-500">
        Enter the company and role. We&apos;ll generate tailored questions from your resume using AI.
      </p>
      <NewInterviewForm />
    </div>
  );
}
