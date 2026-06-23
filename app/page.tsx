import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-bold text-slate-900">InterviewCopilot</h1>
      <p className="max-w-md text-slate-600">
        AI-powered mock interviews tailored to your resume and target company.
      </p>
      <div className="flex gap-3">
        <Link href="/register" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white">
          Get started
        </Link>
        <Link
          href="/login"
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900"
        >
          Log in
        </Link>
      </div>
    </main>
  );
}
