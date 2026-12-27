/**
 * Cookie names and options shared by the Proxy, Route Handlers and Server
 * Components.
 *
 * Keep this module free of `next/headers` imports so the Proxy can use it.
 */

export const ACCESS_TOKEN_COOKIE = "ms_access_token";
export const REFRESH_TOKEN_COOKIE = "ms_refresh_token";

const DEFAULT_REFRESH_TTL_DAYS = 30;

/** Refresh cookie lifetime in seconds; mirrors the API's session lifetime. */
export function refreshMaxAgeSeconds(): number {
  const configured = Number(
    process.env.AUTH_REFRESH_TTL_DAYS ?? DEFAULT_REFRESH_TTL_DAYS,
  );
  const days =
    Number.isFinite(configured) && configured > 0
      ? configured
      : DEFAULT_REFRESH_TTL_DAYS;
  return Math.floor(days * 24 * 60 * 60);
}

/**
 * `Secure` is opt-in so local Docker over plain HTTP keeps working. Enable it
 * with `AUTH_COOKIE_SECURE=true` behind HTTPS.
 */
export function isSecureCookie(): boolean {
  return process.env.AUTH_COOKIE_SECURE === "true";
}

export type AuthCookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

export function authCookieOptions(maxAge: number): AuthCookieOptions {
  return {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}
