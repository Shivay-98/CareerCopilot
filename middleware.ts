import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken } from '@/lib/auth/jwt';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@/lib/auth/cookies';

const PROTECTED_PREFIXES = ['/dashboard', '/resumes', '/interviews', '/profile', '/ats-scanner'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (!isProtected) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  if (accessToken) {
    try {
      await verifyAccessToken(accessToken);
      return NextResponse.next();
    } catch {
      // Expired or invalid — fall through to the refresh check below.
    }
  }

  if (refreshToken) {
    // We don't verify the refresh token here to avoid a DB round-trip on
    // every protected page load. The client-side AuthProvider calls
    // POST /api/auth/refresh on mount and redirects to /login if it fails.
    return NextResponse.next();
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('from', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/resumes/:path*',
    '/interviews/:path*',
    '/profile/:path*',
    '/ats-scanner/:path*',
  ],
};
