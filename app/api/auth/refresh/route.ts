import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { withErrorHandling, successResponse, errorResponse } from '@/lib/apiResponse';
import { refreshSession } from '@/services/authService';
import { setAuthCookies, clearAuthCookies, REFRESH_TOKEN_COOKIE } from '@/lib/auth/cookies';
import { AppError } from '@/lib/errors';

export const POST = withErrorHandling(async (_req: NextRequest) => {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!refreshToken) {
    const response = errorResponse('No active session found', 401, 'UNAUTHORIZED');
    clearAuthCookies(response);
    return response;
  }

  try {
    const tokens = await refreshSession(refreshToken);
    const response = successResponse({ refreshed: true });
    setAuthCookies(response, tokens);
    return response;
  } catch (err) {
    // Any failure here means the session can't be trusted (expired,
    // revoked, or a possible-theft reuse). We clear cookies directly
    // (rather than letting withErrorHandling's generic formatter handle
    // it) so the client cleanly falls back to a logged-out state instead
    // of holding onto a half-valid cookie pair.
    const message = err instanceof AppError ? err.message : 'Session expired. Please log in again.';
    const response = errorResponse(message, 401, 'SESSION_EXPIRED');
    clearAuthCookies(response);
    return response;
  }
});
