export type UserRole = 'student' | 'admin';

/**
 * The shape of a user as exposed to the client — deliberately excludes
 * passwordHash and any other internal-only fields.
 */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  activeResumeId: string | null;
  targetCompanies: string[];
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  user: PublicUser;
  tokens: AuthTokens;
}
