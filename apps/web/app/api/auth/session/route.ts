import { fetchWithSession } from "@/lib/api/session-fetch";
import { noStoreJson } from "@/lib/api/auth-routes";
import { readJsonBody } from "@/lib/api/nest";

/**
 * Session endpoint consumed by TanStack Query. Returning `user: null` for a
 * missing/expired session keeps the client state explicit instead of relying on
 * a 401 error.
 */
export async function GET(): Promise<Response> {
  const response = await fetchWithSession("/auth/me");

  if (response.status === 401) {
    return noStoreJson({ user: null });
  }

  const payload = await readJsonBody(response);

  if (!response.ok) {
    return noStoreJson(
      payload ?? { message: "No pudimos obtener la sesión." },
      response.status,
    );
  }

  return noStoreJson({ user: payload });
}
