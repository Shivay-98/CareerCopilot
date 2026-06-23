import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { getCurrentUser } from '@/services/authService';

export const GET = withErrorHandling(async (_req: NextRequest) => {
  const session = await getSession();
  const user = await getCurrentUser(session.sub);
  return successResponse(user);
});
