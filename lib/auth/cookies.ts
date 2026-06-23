import type { NextResponse } from 'next/server';

const isProd = process.env.NODE_ENV === 'production';

export const ACCESS_TOKEN_COOKIE = 'ic_access_token';
export const REFRESH_TOKEN_COOKIE = 'ic_refresh_token';

const ACCESS_TOKEN_MAX_AGE = 15 * 60; // seconds
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60; // seconds

/**
 * Both cookies use path "/" (rather than scoping the refresh cookie to
 * "/api/auth") so that `middleware.ts` — which protects page routes like
 * /dashboard — can see whether a refresh token exists at all. Since both
 * cookies are httpOnly + Secure + SameSite=Strict, JS on the page can never
 * read them and they're never sent cross-site, so the broader path doesn't
 * meaningfully widen the attack surface.
 */
export function setAuthCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken: string }
): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });
  response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, '', { path: '/', maxAge: 0 });
  response.cookies.set(REFRESH_TOKEN_COOKIE, '', { path: '/', maxAge: 0 });
}
