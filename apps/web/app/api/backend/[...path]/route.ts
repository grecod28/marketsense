import { fetchWithSession } from "@/lib/api/session-fetch";
import { noStoreJson } from "@/lib/api/auth-routes";

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

/**
 * Generic BFF endpoint: the browser calls `/api/backend/<path>` and this
 * handler attaches the `Authorization` header from the `HttpOnly` cookie.
 *
 * Keeping the token out of the client means every request to the API goes
 * through code that can also rotate the refresh token when needed.
 */
async function handle(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  if (!ALLOWED_METHODS.has(request.method)) {
    return noStoreJson({ message: "Método no permitido." }, 405);
  }

  const { path } = await context.params;
  const segments = path.filter(
    (segment) => segment.length > 0 && segment !== "." && segment !== "..",
  );

  if (segments.length === 0) {
    return noStoreJson({ message: "Ruta no válida." }, 400);
  }

  // Auth endpoints return or consume tokens, so they are only reachable through
  // the dedicated `/api/auth/*` handlers that keep them in `HttpOnly` cookies.
  if (segments[0] === "auth") {
    return noStoreJson({ message: "Ruta no disponible." }, 404);
  }

  const search = new URL(request.url).search;
  const target = `/${segments.join("/")}${search}`;

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }
  const accept = request.headers.get("accept");
  if (accept) {
    headers.set("accept", accept);
  }

  let body: BodyInit | undefined;
  if (request.method !== "GET" && request.method !== "DELETE") {
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > 0) {
      body = buffer;
    }
  }

  const response = await fetchWithSession(target, {
    method: request.method,
    headers,
    body,
  });

  const responseHeaders = new Headers({ "cache-control": "no-store" });
  const responseContentType = response.headers.get("content-type");
  if (responseContentType) {
    responseHeaders.set("content-type", responseContentType);
  }

  const responseBody =
    response.status === 204 ? null : await response.arrayBuffer();

  return new Response(responseBody, {
    status: response.status,
    headers: responseHeaders,
  });
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
