import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { loginSchema } from '@/lib/validators/auth';
import { loginUser } from '@/services/authService';
import { setAuthCookies } from '@/lib/auth/cookies';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { RateLimitError } from '@/lib/errors';

export const POST = withErrorHandling(async (req: NextRequest) => {
  const body = await req.json();
  const input = loginSchema.parse(body);

  const ip = getClientIp(req);
  // Keyed by IP+email rather than just IP or just email: a single
  // attacker can't lock out a real user by spamming bad attempts against
  // their address from elsewhere, while credential-stuffing against one
  // account from one IP still gets throttled.
  const rateLimit = checkRateLimit(`login:${ip}:${input.email}`, 5, 10 * 60 * 1000);
  if (!rateLimit.allowed) {
    throw new RateLimitError('Too many login attempts. Please try again in a few minutes.');
  }

  const { user, tokens } = await loginUser(input);

  const response = successResponse(user, 200);
  setAuthCookies(response, tokens);
  return response;
});
