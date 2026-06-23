import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import { User, type UserDocument } from '@/models/User';
import { RefreshToken } from '@/models/RefreshToken';
import { hashPassword, comparePassword } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '@/lib/auth/jwt';
import { ConflictError, UnauthorizedError, NotFoundError } from '@/lib/errors';
import type { RegisterInput, LoginInput } from '@/lib/validators/auth';
import type { AuthResult, AuthTokens, PublicUser } from '@/types/auth';

const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    activeResumeId: user.activeResumeId ? user.activeResumeId.toString() : null,
    targetCompanies: user.targetCompanies ?? [],
    createdAt: user.createdAt.toISOString(),
  };
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueTokenPair(user: UserDocument): Promise<AuthTokens> {
  const jti = crypto.randomUUID();

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({ sub: user._id.toString(), email: user.email, role: user.role }),
    signRefreshToken({ sub: user._id.toString(), jti }),
  ]);

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return { accessToken, refreshToken };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  
  await connectDB();

  const existing = await User.findOne({ email: input.email }).lean();
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  const tokens = await issueTokenPair(user);
  return { user: toPublicUser(user), tokens };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  await connectDB();

  // .select('+passwordHash') is required because the schema excludes it
  // by default (see models/User.ts).
  const user = await User.findOne({ email: input.email }).select('+passwordHash');

  // Deliberately generic error in both branches below: never reveal
  // whether the failure was an unknown email or a wrong password, since
  // that distinction lets an attacker enumerate valid accounts.
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isValid = await comparePassword(input.password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const tokens = await issueTokenPair(user);
  return { user: toPublicUser(user), tokens };
}

export async function refreshSession(refreshToken: string): Promise<AuthTokens> {
  await connectDB();

  const payload = await verifyRefreshToken(refreshToken);
  const tokenHash = hashToken(refreshToken);

  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored || stored.revoked) {
    // The token is cryptographically valid (signature + expiry check out)
    // but absent or already revoked in the DB. That combination only
    // happens if someone is replaying an old/stolen token, so we treat it
    // as a theft signal and revoke every session for this user.
    await RefreshToken.updateMany({ userId: payload.sub }, { revoked: true });
    throw new UnauthorizedError('Session is no longer valid. Please log in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  // Rotation: the token just used is immediately revoked, and a brand-new
  // pair is issued. This bounds how long a leaked refresh token stays
  // useful — at most until its next use, which the legitimate client
  // performs automatically and frequently.
  stored.revoked = true;
  await stored.save();

  return issueTokenPair(user);
}

export async function logoutUser(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) return;
  await connectDB();
  const tokenHash = hashToken(refreshToken);
  await RefreshToken.updateOne({ tokenHash }, { revoked: true });
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  await connectDB();
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return toPublicUser(user);
}
