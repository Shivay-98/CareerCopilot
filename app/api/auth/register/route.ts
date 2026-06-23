import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { registerSchema } from '@/lib/validators/auth';
import { registerUser } from '@/services/authService';
import { setAuthCookies } from '@/lib/auth/cookies';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { RateLimitError } from '@/lib/errors';

export const POST = withErrorHandling(async (req: NextRequest) => {
  const ip = getClientIp(req);
  // 10 registrations/hour per IP — generous for real users, enough to
  // blunt scripted mass account creation.
  const rateLimit = checkRateLimit(`register:${ip}`, 10, 60 * 60 * 1000);
  if (!rateLimit.allowed) {
    throw new RateLimitError('Too many registration attempts. Please try again later.');
  }

  const body = await req.json();
  const input = registerSchema.parse(body);

  const { user, tokens } = await registerUser(input);

  const response = successResponse(user, 201);
  setAuthCookies(response, tokens);
  return response;
});
