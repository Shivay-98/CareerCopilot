import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { logoutUser } from '@/services/authService';
import { clearAuthCookies, REFRESH_TOKEN_COOKIE } from '@/lib/auth/cookies';

export const POST = withErrorHandling(async (_req: NextRequest) => {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  // Revoke server-side first, then clear cookies — if revocation fails
  // we don't want the client to believe it's logged out while the
  // refresh token is still technically valid in the DB.
  await logoutUser(refreshToken);

  const response = successResponse({ loggedOut: true });
  clearAuthCookies(response);
  return response;
});
