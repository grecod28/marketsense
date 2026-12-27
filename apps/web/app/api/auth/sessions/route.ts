import { fetchWithSession } from "@/lib/api/session-fetch";
import { forwardJson, noContent } from "@/lib/api/auth-routes";
import { clearAuthCookies } from "@/lib/auth/session";

export async function GET(): Promise<Response> {
  const response = await fetchWithSession("/auth/sessions");
  return forwardJson(response);
}

/** Revokes every session, including the current one, so cookies are cleared. */
export async function DELETE(): Promise<Response> {
  const response = await fetchWithSession("/auth/sessions", {
    method: "DELETE",
  });

  if (response.ok) {
    await clearAuthCookies();
  }

  return response.status === 204 ? noContent() : forwardJson(response);
}
