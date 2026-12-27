import { cookies } from "next/headers";
import { clearAuthCookies, setAuthCookies } from "@/lib/auth/session";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookies";
import { requestTokenRefresh } from "@/lib/auth/refresh";
import { noStoreJson } from "@/lib/api/auth-routes";

/**
 * Rotates the refresh token and stores the new pair in `HttpOnly` cookies.
 * Exposed for clients that want to extend a session proactively.
 */
export async function POST(): Promise<Response> {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!refreshToken) {
    return noStoreJson({ message: "No hay una sesión activa." }, 401);
  }

  try {
    const tokens = await requestTokenRefresh(refreshToken);
    await setAuthCookies(tokens);
    return noStoreJson({ expiresIn: tokens.expiresIn });
  } catch {
    await clearAuthCookies();
    return noStoreJson({ message: "La sesión expiró." }, 401);
  }
}
