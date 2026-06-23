import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { createInterview, listInterviews } from '@/services/interviewService';
import { createInterviewSchema } from '@/lib/validators/interview';

/**
 * POST /api/interviews
 * Body: { company, role, resumeId? }
 *
 * Creates a new interview session and calls Gemini to generate questions.
 * Expect ~2–5 s latency while the AI generates — this is synchronous by
 * design so the client receives a fully-formed session with all questions
 * in one response rather than having to poll for readiness.
 */
export const POST = withErrorHandling(async (req: NextRequest) => {
  const session = await getSession();
  const body = await req.json();
  const input = createInterviewSchema.parse(body);
  const interview = await createInterview(session.sub, input);
  return successResponse(interview, 201);
});

/**
 * GET /api/interviews
 * Returns all sessions for the current user, newest first.
 * Does NOT include question text or evaluations — use GET /api/interviews/[id].
 */
export const GET = withErrorHandling(async (_req: NextRequest) => {
  const session = await getSession();
  const interviews = await listInterviews(session.sub);
  return successResponse(interviews);
});
