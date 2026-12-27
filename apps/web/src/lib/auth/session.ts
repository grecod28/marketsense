import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AuthenticatedUser, TokenPair } from "@/types/auth";
import { getApiUrl } from "../api/config";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  authCookieOptions,
  refreshMaxAgeSeconds,
} from "./cookies";
import { getJwtSessionId, isAccessTokenExpired } from "./jwt";

export async function getAccessToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE)?.value;
}

/** Session id of the access token cookie, if it can be decoded. */
export async function getCurrentSessionId(): Promise<string | null> {
  const accessToken = await getAccessToken();
  return accessToken ? getJwtSessionId(accessToken) : null;
}

export async function getRefreshToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(REFRESH_TOKEN_COOKIE)?.value;
}

/** Writes a token pair to `HttpOnly` cookies. Route Handlers only. */
export async function setAuthCookies(tokens: TokenPair): Promise<void> {
  const store = await cookies();
  store.set(
    ACCESS_TOKEN_COOKIE,
    tokens.accessToken,
    authCookieOptions(tokens.expiresIn),
  );
  store.set(
    REFRESH_TOKEN_COOKIE,
    tokens.refreshToken,
    authCookieOptions(refreshMaxAgeSeconds()),
  );
}

/** Expires both auth cookies. Route Handlers only. */
export async function clearAuthCookies(): Promise<void> {
  const store = await cookies();
  store.set(ACCESS_TOKEN_COOKIE, "", authCookieOptions(0));
  store.set(REFRESH_TOKEN_COOKIE, "", authCookieOptions(0));
}

/**
 * Reads the current user from the API using the access token cookie.
 *
 * Server Components must not rotate the refresh token: they cannot persist the
 * rotated cookies, which would make the next request look like refresh-token
 * reuse. The Proxy refreshes before rendering, so a missing or expired access
 * token here simply means "anonymous".
 */
export const getServerSession = cache(
  async (): Promise<AuthenticatedUser | null> => {
    const accessToken = await getAccessToken();
    if (!accessToken || isAccessTokenExpired(accessToken)) {
      return null;
    }

    try {
      const response = await fetch(`${getApiUrl()}/auth/me`, {
        headers: {
          accept: "application/json",
          authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        return null;
      }

      return (await response.json()) as AuthenticatedUser;
    } catch {
      return null;
    }
  },
);

/** Server-side guard for protected pages and layouts. */
export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  return user;
}
