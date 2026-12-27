import { fetchWithSession } from "@/lib/api/session-fetch";
import { forwardJson, noContent } from "@/lib/api/auth-routes";
import { clearAuthCookies, getCurrentSessionId } from "@/lib/auth/session";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(
  _request: Request,
  { params }: RouteContext,
): Promise<Response> {
  const { id } = await params;
  const response = await fetchWithSession(
    `/auth/sessions/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );

  if (response.ok) {
    const currentId = await getCurrentSessionId();
    if (currentId === id) {
      await clearAuthCookies();
    }
  }

  return response.status === 204 ? noContent() : forwardJson(response);
}
