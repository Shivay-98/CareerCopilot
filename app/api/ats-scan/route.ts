import { NextRequest } from 'next/server';
import { z } from 'zod';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { connectDB } from '@/lib/db';
import { Resume } from '@/models/Resume';
import { User } from '@/models/User';
import { analyseResumeForATS } from '@/lib/gemini/ats';
import { NotFoundError, ValidationError } from '@/lib/errors';

const atsSchema = z.object({
  resumeId:       z.string().optional(),
  jobDescription: z
    .string()
    .trim()
    .min(50, 'Job description must be at least 50 characters')
    .max(5000, 'Job description must be 5000 characters or less'),
});

/**
 * POST /api/ats-scan
 * Body: { jobDescription: string, resumeId?: string }
 *
 * Uses the user's active resume (or a specified one) and calls Gemini to
 * produce an ATS keyword-match report. Results are NOT persisted — this
 * is a stateless analysis endpoint that can be called repeatedly with
 * different job descriptions without polluting the DB.
 */
export const POST = withErrorHandling(async (req: NextRequest) => {
  const session = await getSession();
  await connectDB();

  const body = await req.json();
  const input = atsSchema.parse(body);

  // Resolve which resume to use
  let resumeId = input.resumeId;
  if (!resumeId) {
    const user = await User.findById(session.sub).lean();
    resumeId = user?.activeResumeId?.toString();
  }

  if (!resumeId) {
    throw new ValidationError(
      'No active resume found. Upload or activate a resume before running an ATS scan.'
    );
  }

  const resume = await Resume.findOne({ _id: resumeId, userId: session.sub }).select('+extractedText');
  if (!resume) throw new NotFoundError('Resume not found.');

  const result = await analyseResumeForATS(resume.extractedText, input.jobDescription);
  return successResponse(result);
});
