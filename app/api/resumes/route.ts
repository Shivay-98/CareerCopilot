import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { uploadResume, listResumes } from '@/services/resumeService';
import { labelSchema } from '@/lib/validators/resume';
import { ValidationError } from '@/lib/errors';

/**
 * POST /api/resumes
 * Accepts: multipart/form-data with fields:
 *   - file: PDF (required)
 *   - label: string (optional, max 80 chars)
 */
export const POST = withErrorHandling(async (req: NextRequest) => {
  const session = await getSession();

  // Next.js App Router parses multipart natively — no multer or busboy needed.
  const formData = await req.formData();
  const file = formData.get('file');
  const rawLabel = formData.get('label');

  if (!(file instanceof File)) {
    throw new ValidationError('A PDF file is required (field name: "file").');
  }

  // Validate optional label
  const { label } = labelSchema.parse({ label: rawLabel ?? undefined });

  const resume = await uploadResume(session.sub, file, label);
  return successResponse(resume, 201);
});

/**
 * GET /api/resumes
 * Returns all resume versions for the authenticated user, sorted by version desc.
 * Does NOT include extractedText (use GET /api/resumes/[id] for that).
 */
export const GET = withErrorHandling(async (_req: NextRequest) => {
  const session = await getSession();
  const resumes = await listResumes(session.sub);
  return successResponse(resumes);
});
