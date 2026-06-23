import { NextRequest } from 'next/server';
import { withErrorHandling, successResponse } from '@/lib/apiResponse';
import { getSession } from '@/lib/auth/getSession';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { comparePassword, hashPassword } from '@/lib/auth/password';
import { updateProfileSchema, changePasswordSchema } from '@/lib/validators/profile';
import { NotFoundError, AppError, ValidationError } from '@/lib/errors';

/**
 * PATCH /api/users/me
 *
 * Handles two distinct sub-operations in one route based on which fields
 * are present in the request body:
 *
 *  1. Profile update  — { name, targetCompanies? }
 *  2. Password change — { currentPassword, newPassword, confirmPassword }
 *
 * They're kept in one endpoint to avoid proliferating routes, but the
 * service logic for each is validated independently via Zod so partial
 * payloads are rejected cleanly rather than silently ignored.
 */
export const PATCH = withErrorHandling(async (req: NextRequest) => {
  const session = await getSession();
  await connectDB();

  const user = await User.findById(session.sub);
  if (!user) throw new NotFoundError('User not found');

  const body = await req.json() as Record<string, unknown>;

  // ── Password change path ──────────────────────────────────────────────
  if ('currentPassword' in body) {
    const input = changePasswordSchema.parse(body);

    // Re-fetch with passwordHash since select: false excludes it
    const userWithHash = await User.findById(session.sub).select('+passwordHash');
    if (!userWithHash) throw new NotFoundError('User not found');

    const valid = await comparePassword(input.currentPassword, userWithHash.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
    }

    if (input.newPassword === input.currentPassword) {
      throw new ValidationError('New password must differ from the current password');
    }

    userWithHash.passwordHash = await hashPassword(input.newPassword);
    await userWithHash.save();

    return successResponse({ passwordChanged: true });
  }

  // ── Profile update path ───────────────────────────────────────────────
  const input = updateProfileSchema.parse(body);
  user.name = input.name;
  if (input.targetCompanies !== undefined) {
    user.targetCompanies = input.targetCompanies;
  }
  await user.save();

  return successResponse({
    id:              user._id.toString(),
    name:            user.name,
    email:           user.email,
    targetCompanies: user.targetCompanies,
  });
});
