type JwtPayload = {
  exp?: unknown;
  sid?: unknown;
  sub?: unknown;
  [key: string]: unknown;
};

/**
 * Decodes the payload of a JWT without verifying its signature.
 *
 * The API is the only component that verifies tokens; the front only reads
 * `exp` to decide whether to refresh and `sid` to know which session is
 * current.
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const encoded = parts[1];
  if (!encoded) {
    return null;
  }

  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const payload: unknown = JSON.parse(atob(padded));
    return typeof payload === "object" && payload !== null
      ? (payload as JwtPayload)
      : null;
  } catch {
    return null;
  }
}

export function getJwtExpiry(token: string): number | null {
  const payload = decodeJwtPayload(token);
  return typeof payload?.exp === "number" ? payload.exp : null;
}

export function getJwtSessionId(token: string): string | null {
  const payload = decodeJwtPayload(token);
  return typeof payload?.sid === "string" ? payload.sid : null;
}

/**
 * Treats a token as expired slightly before its real expiry so a request never
 * leaves with a token that expires while in flight.
 */
export function isAccessTokenExpired(
  token: string | undefined,
  skewSeconds = 30,
): boolean {
  if (!token) {
    return true;
  }

  const expiry = getJwtExpiry(token);
  if (expiry === null) {
    return true;
  }

  return expiry * 1000 <= Date.now() + skewSeconds * 1000;
}
