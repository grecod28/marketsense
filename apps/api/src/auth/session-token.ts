import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface IssuedRefreshToken {
  sessionId: string;
  /** Opaque token handed to the client: `<sessionId>.<secret>`. */
  token: string;
  /** SHA-256 hex digest persisted in `Session.refreshTokenHash`. */
  tokenHash: string;
}

export function hashRefreshSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

/**
 * Creates a refresh token for a brand new session. The session id is generated
 * here (not by the database) so the token can be built before the row exists.
 */
export function createRefreshToken(
  sessionId: string = randomUUID(),
): IssuedRefreshToken {
  const secret = randomBytes(48).toString('base64url');
  return {
    sessionId,
    token: `${sessionId}.${secret}`,
    tokenHash: hashRefreshSecret(secret),
  };
}

/** Builds a new secret for an existing session, used on refresh token rotation. */
export function rotateRefreshToken(sessionId: string): IssuedRefreshToken {
  return createRefreshToken(sessionId);
}

export function parseRefreshToken(
  token: string,
): { sessionId: string; secret: string } | null {
  const separator = token.indexOf('.');
  if (separator <= 0 || separator === token.length - 1) {
    return null;
  }
  const sessionId = token.slice(0, separator);
  const secret = token.slice(separator + 1);
  // 48 random bytes in base64url are 64 characters; reject anything shorter,
  // malformed or carrying extra separators.
  if (
    !UUID_PATTERN.test(sessionId) ||
    secret.length < 32 ||
    secret.includes('.')
  ) {
    return null;
  }
  return { sessionId, secret };
}

/** Constant-time comparison of a presented secret against the stored hash. */
export function refreshTokenMatches(
  secret: string,
  expectedHashHex: string,
): boolean {
  const actual = Buffer.from(hashRefreshSecret(secret), 'utf8');
  const expected = Buffer.from(expectedHashHex, 'utf8');
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}
