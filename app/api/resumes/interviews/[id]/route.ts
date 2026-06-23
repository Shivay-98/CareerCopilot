import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { getInterview } from '@/services/interviewService';

type Context = { params: Promise<{ id: string }> };

export const GET = withErrorHandling(async (req: NextRequest, context?: unknown) => {
  const session = await getSession();
  const { id } = await (context as Context).params;
  const interview = await getInterview(session.sub, id);
  return successResponse(interview);
});
