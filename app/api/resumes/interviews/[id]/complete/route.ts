import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { completeInterview } from '@/services/interviewService';

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/interviews/[id]/complete
 * No body required.
 *
 * Marks the session as completed and computes the overall score.
 * Idempotent — safe to call more than once (e.g. on a network retry).
 */
export const POST = withErrorHandling(async (req: NextRequest, context?: unknown) => {
  const session = await getSession();
  const { id } = await (context as Context).params;
  const interview = await completeInterview(session.sub, id);
  return successResponse(interview);
});
