import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { InterviewSession } from '@/components/interviews/InterviewSession';
import { getSession } from '@/lib/auth/getSession';
import { getInterview } from '@/services/interviewService';
import { connectDB } from '@/lib/db';

/**
 * This is a Server Component that pre-fetches the interview on the server
 * so the user sees questions immediately without a client-side loading spinner.
 * The InterviewSession client component handles all subsequent interactions.
 */
export default async function InterviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Server-side auth — getSession reads the cookie via next/headers.
  let session;
  try {
    session = await getSession();
  } catch {
    notFound();
  }

  await connectDB();

  let interview;
  try {
    interview = await getInterview(session.sub, id);
  } catch {
    notFound();
  }

  // Redirect completed sessions to results
  if (interview.status === 'completed') {
    const { redirect } = await import('next/navigation');
    redirect(`/interviews/${id}/results`);
  }

  return <InterviewSession initial={interview} />;
}
