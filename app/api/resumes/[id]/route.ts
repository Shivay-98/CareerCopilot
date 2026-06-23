import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { getResume, deleteResume } from '@/services/resumeService';

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/resumes/[id]
 * Returns a single resume including extractedText (omitted from list endpoint).
 */
export const GET = withErrorHandling(async (req: NextRequest, context?: unknown) => {
  const session = await getSession();
  const { id } = await (context as Context).params;
  const resume = await getResume(session.sub, id);
  return successResponse(resume);
});

/**
 * DELETE /api/resumes/[id]
 * Deletes the file from Cloudinary, removes the DB record, and
 * auto-promotes the next most-recent resume as active if needed.
 */
export const DELETE = withErrorHandling(async (req: NextRequest, context?: unknown) => {
  const session = await getSession();
  const { id } = await (context as Context).params;
  await deleteResume(session.sub, id);
  return successResponse({ deleted: true });
});
