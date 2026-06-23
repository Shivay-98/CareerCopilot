import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { submitAnswer } from '@/services/interviewService';
import { submitAnswerSchema } from '@/lib/validators/interview';

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/interviews/[id]/answer
 * Body: { questionIndex: number, answer: string }
 *
 * Submits the user's answer for one question, calls Gemini to evaluate it,
 * and returns the evaluated question (with score, feedback, strengths,
 * improvements). Expect ~1–3 s latency for the AI evaluation.
 */
export const POST = withErrorHandling(async (req: NextRequest, context?: unknown) => {
  const session = await getSession();
  const { id } = await (context as Context).params;
  const body = await req.json();
  const input = submitAnswerSchema.parse(body);
  const question = await submitAnswer(session.sub, id, input);
  return successResponse(question);
});
