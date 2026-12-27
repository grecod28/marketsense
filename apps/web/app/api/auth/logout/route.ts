import { fetchWithSession } from "@/lib/api/session-fetch";
import { noContent } from "@/lib/api/auth-routes";
import { clearAuthCookies } from "@/lib/auth/session";

/**
 * Revokes the current session server-side (refreshing first when the access
 * token already expired) and always clears the local cookies.
 */
export async function POST(): Promise<Response> {
  await fetchWithSession("/auth/logout", { method: "POST" });
  await clearAuthCookies();
  return noContent();
}
