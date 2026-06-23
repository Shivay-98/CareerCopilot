import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { AppError } from '@/lib/errors';
import type { UserRole } from '@/types/auth';

/**
 * We use `jose` instead of the more common `jsonwebtoken` package for one
 * specific reason: `jsonwebtoken` depends on Node's `crypto` module, which
 * is unavailable in the Edge runtime that Next.js middleware runs on by
 * default. `jose` is built on Web Crypto and works identically in both
 * Node (API routes) and Edge (middleware), so the exact same verification
 * function can protect both layers without duplicating logic.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const ACCESS_SECRET = new TextEncoder().encode(requireEnv('JWT_ACCESS_SECRET'));
const REFRESH_SECRET = new TextEncoder().encode(requireEnv('JWT_REFRESH_SECRET'));

const ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_EXPIRES_IN ?? '15m';
const REFRESH_TOKEN_TTL = process.env.REFRESH_TOKEN_EXPIRES_IN ?? '7d';

export interface AccessTokenPayload extends JWTPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface RefreshTokenPayload extends JWTPayload {
  sub: string;
  jti: string; // unique token id, correlates with the hashed DB record
}

export async function signAccessToken(payload: {
  sub: string;
  email: string;
  role: UserRole;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_TTL)
    .sign(ACCESS_SECRET);
}

export async function signRefreshToken(payload: { sub: string; jti: string }): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_TTL)
    .sign(REFRESH_SECRET);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  try {
    const { payload } = await jwtVerify(token, ACCESS_SECRET);
    return payload as AccessTokenPayload;
  } catch {
    throw new AppError('Invalid or expired access token', 401, 'INVALID_ACCESS_TOKEN');
  }
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_SECRET);
    return payload as RefreshTokenPayload;
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }
}
