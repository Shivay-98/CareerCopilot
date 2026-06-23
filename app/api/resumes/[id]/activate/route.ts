import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { activateResume } from '@/services/resumeService';

type Context = { params: Promise<{ id: string }> };

/**
 * PATCH /api/resumes/[id]/activate
 * Sets the given resume as the user's active resume (stored on User.activeResumeId).
 * The active resume is the one used when creating a new interview session.
 */
export const PATCH = withErrorHandling(async (req: NextRequest, context?: unknown) => {
  const session = await getSession();
  const { id } = await (context as Context).params;
  const resume = await activateResume(session.sub, id);
  return successResponse(resume);
});
