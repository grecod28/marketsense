/** Shapes returned by the NestJS API and the BFF route handlers. */

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
};

export type AuthenticatedUser = AuthUser & {
  /** Session that authenticated the current request. */
  sessionId: string;
};

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  /** Access token lifetime in seconds. */
  expiresIn: number;
};

export type AuthResponse = TokenPair & {
  user: AuthUser;
};

export type SessionInfo = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  /** True for the session that authenticated the current request. */
  current: boolean;
};

/** `GET /api/auth/session` */
export type SessionResponse = {
  user: AuthenticatedUser | null;
};

/** `POST /api/auth/login` and `POST /api/auth/register` */
export type AuthResult = {
  user: AuthenticatedUser;
  expiresIn: number;
};

/** `DELETE /api/auth/sessions` */
export type RevokeAllSessionsResponse = {
  revoked: number;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
};
