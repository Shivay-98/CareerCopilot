/**
 * In-memory fixed-window rate limiter.
 *
 * NOTE (read before deploying): this works correctly on a single
 * long-lived Node process (e.g. local dev, or one Render/Railway
 * instance). On serverless platforms like Vercel, each invocation can
 * land on a different instance with its own memory, so this limiter
 * does NOT enforce a true global limit across instances in production.
 *
 * The interface below (`checkRateLimit`) is intentionally provider-agnostic
 * so that swapping this implementation for a shared store — e.g. Upstash
 * Redis via `@upstash/ratelimit` — later requires no changes at call sites.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, resetAt: existing.resetAt };
}

export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0]?.trim() ?? 'unknown';
  }
  return req.headers.get('x-real-ip') ?? 'unknown';
}
