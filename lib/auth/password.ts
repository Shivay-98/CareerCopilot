import bcrypt from 'bcryptjs';

// 12 rounds is the current standard balance between brute-force resistance
// and acceptable hashing latency (~150-250ms) for an interactive login flow.
const SALT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
