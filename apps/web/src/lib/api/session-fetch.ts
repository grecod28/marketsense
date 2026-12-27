import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "../auth/cookies";
import { isAccessTokenExpired } from "../auth/jwt";
import { requestTokenRefresh } from "../auth/refresh";
import { clearAuthCookies, setAuthCookies } from "../auth/session";
import { nestFetch, type NestRequestOptions } from "./nest";

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });
}

/**
 * Calls the NestJS API with the access token cookie.
 *
 * Route Handlers only: when the access token is missing, expired or rejected,
 * it rotates the refresh token and persists the new pair in cookies. The
 * request is retried at most once, so a rejected session never rotates the same
 * refresh token twice (which the API treats as reuse and revokes).
 */
export async function fetchWithSession(
  path: string,
  options: NestRequestOptions = {},
): Promise<Response> {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  let canRefresh = Boolean(refreshToken);

  const refresh = async (): Promise<string | null> => {
    if (!canRefresh || !refreshToken) {
      return null;
    }
    canRefresh = false;

    try {
      const tokens = await requestTokenRefresh(refreshToken);
      await setAuthCookies(tokens);
      accessToken = tokens.accessToken;
      return accessToken;
    } catch {
      await clearAuthCookies();
      accessToken = undefined;
      return null;
    }
  };

  if ((!accessToken || isAccessTokenExpired(accessToken)) && canRefresh) {
    await refresh();
  }

  if (!accessToken) {
    return jsonError("No hay una sesión activa.", 401);
  }

  try {
    let response = await nestFetch(path, { ...options, accessToken });

    if (response.status === 401 && canRefresh) {
      const refreshed = await refresh();
      if (refreshed) {
        response = await nestFetch(path, {
          ...options,
          accessToken: refreshed,
        });
      }
    }

    return response;
  } catch {
    return jsonError("No pudimos contactar la API.", 502);
  }
}
