import { NextResponse, type NextRequest } from "next/server";
import type { TokenPair } from "@/types/auth";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  authCookieOptions,
  refreshMaxAgeSeconds,
} from "@/lib/auth/cookies";
import { isAccessTokenExpired } from "@/lib/auth/jwt";
import { requestTokenRefresh } from "@/lib/auth/refresh";

/** Routes that require a session. */
const PROTECTED_PREFIXES = ["/dashboard"];

/** Pages that signed-in users should not see. */
const GUEST_ONLY_PATHS = ["/login", "/register"];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isGuestOnly(pathname: string): boolean {
  return GUEST_ONLY_PATHS.includes(pathname);
}

/**
 * Refreshes the session before a page renders and guards protected routes.
 *
 * The refreshed pair is written both to the outgoing response and to the
 * forwarded request headers, so the Server Component rendering this request
 * reads the new access token instead of the expired one.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  let accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  let rotated: TokenPair | null = null;
  let refreshFailed = false;

  if ((!accessToken || isAccessTokenExpired(accessToken)) && refreshToken) {
    try {
      rotated = await requestTokenRefresh(refreshToken);
      accessToken = rotated.accessToken;
      request.cookies.set(ACCESS_TOKEN_COOKIE, rotated.accessToken);
      request.cookies.set(REFRESH_TOKEN_COOKIE, rotated.refreshToken);
    } catch {
      refreshFailed = true;
      accessToken = undefined;
      request.cookies.delete(ACCESS_TOKEN_COOKIE);
      request.cookies.delete(REFRESH_TOKEN_COOKIE);
    }
  }

  const authenticated = Boolean(
    accessToken && !isAccessTokenExpired(accessToken),
  );

  const withCookies = <T extends NextResponse>(response: T): T => {
    if (rotated) {
      response.cookies.set(
        ACCESS_TOKEN_COOKIE,
        rotated.accessToken,
        authCookieOptions(rotated.expiresIn),
      );
      response.cookies.set(
        REFRESH_TOKEN_COOKIE,
        rotated.refreshToken,
        authCookieOptions(refreshMaxAgeSeconds()),
      );
    } else if (refreshFailed) {
      response.cookies.set(ACCESS_TOKEN_COOKIE, "", authCookieOptions(0));
      response.cookies.set(REFRESH_TOKEN_COOKIE, "", authCookieOptions(0));
    }

    return response;
  };

  if (authenticated && isGuestOnly(pathname)) {
    return withCookies(
      NextResponse.redirect(new URL("/dashboard", request.url)),
    );
  }

  if (!authenticated && isProtected(pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", `${pathname}${search}`);
    return withCookies(NextResponse.redirect(loginUrl));
  }

  if (pathname === "/") {
    return withCookies(
      NextResponse.redirect(
        new URL(authenticated ? "/dashboard" : "/login", request.url),
      ),
    );
  }

  return withCookies(
    NextResponse.next({ request: { headers: request.headers } }),
  );
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
