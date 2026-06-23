import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from '@/lib/errors';

export function successResponse<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ success: true, data }, { status });
}

export function errorResponse(message: string, status: number, code: string): NextResponse {
  return NextResponse.json({ success: false, error: { code, message } }, { status });
}

/**
 * Next.js dynamic route handlers receive a second `context` argument
 * containing `{ params }`. We type it as `unknown` here so the same HOC
 * works for both plain routes (no params) and dynamic segments (with params)
 * without needing two separate wrappers. Each handler casts it internally
 * to its own Params type.
 */
type RouteHandler = (req: NextRequest, context?: unknown) => Promise<NextResponse>;

/**
 * Wraps a Route Handler so every endpoint shares the same error-handling
 * behavior instead of repeating try/catch in every file.
 *
 * - AppError (and subclasses) -> mapped to their declared status/code.
 * - ZodError (validation)     -> 422 with a readable message.
 * - Anything else             -> logged server-side, 500 returned to the
 *                                client without leaking internals.
 */
export function withErrorHandling(handler: RouteHandler): RouteHandler {
  return async (req: NextRequest, context?: unknown) => {
    try {
      return await handler(req, context);
    } catch (err) {
      if (err instanceof AppError) {
        return errorResponse(err.message, err.statusCode, err.code);
      }
      if (err instanceof ZodError) {
        const message = err.errors.map((e) => e.message).join(', ');
        return errorResponse(message, 422, 'VALIDATION_ERROR');
      }
      console.error('Unhandled API error:', err);
      return errorResponse('Something went wrong. Please try again.', 500, 'INTERNAL_ERROR');
    }
  };
}
