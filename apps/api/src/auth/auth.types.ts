export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

export interface AuthenticatedUser extends PublicUser {
  sessionId: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

export interface AuthResponse extends TokenPair {
  user: PublicUser;
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  /** True for the session that authenticated the current request. */
  current: boolean;
}

export interface SessionMetadata {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface AccessTokenPayload {
  /** User id. */
  sub: string;
  /** Session id; every access token is tied to one session so revoking it cuts access immediately. */
  sid: string;
  email: string;
  /** Unique token id so refreshed access tokens are never byte-identical. */
  jti: string;
}
