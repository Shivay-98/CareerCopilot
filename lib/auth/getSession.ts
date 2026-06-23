import { cookies } from 'next/headers';
import { verifyAccessToken, type AccessTokenPayload } from '@/lib/auth/jwt';
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth/cookies';
import { UnauthorizedError } from '@/lib/errors';

/**
 * Reads and verifies the access token from the request cookies.
 * This is the standard guard for every protected API route going
 * forward (resumes, interviews, reports, etc.) — not just auth's own
 * /me endpoint — so it lives in lib/auth rather than inside the auth
 * service.
 */
export async function getSession(): Promise<AccessTokenPayload> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    throw new UnauthorizedError('Not authenticated');
  }

  return verifyAccessToken(token);
}
