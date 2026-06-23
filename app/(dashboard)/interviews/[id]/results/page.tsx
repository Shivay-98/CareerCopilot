import { notFound } from 'next/navigation';
import { InterviewResults } from '@/components/interviews/InterviewResults';
import { getSession } from '@/lib/auth/getSession';
import { getInterview } from '@/services/interviewService';
import { connectDB } from '@/lib/db';

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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

  return <InterviewResults interview={interview} />;
}
