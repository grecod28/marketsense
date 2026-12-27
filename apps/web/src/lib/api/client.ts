import { ApiError } from "./errors";

/** Parses a response body, tolerating empty bodies and non-JSON payloads. */
function parse(text: string): unknown {
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Browser-side request helper for the BFF under `/api`.
 *
 * Cookies are `HttpOnly`, so no token ever passes through this function; the
 * browser sends them automatically and the Route Handlers attach the
 * `Authorization` header.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);

  if (!headers.has("accept")) {
    headers.set("accept", "application/json");
  }
  if (init.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, null, "No pudimos contactar el servidor.");
  }

  const payload = parse(await response.text());

  if (!response.ok) {
    throw new ApiError(response.status, payload);
  }

  return payload as T;
}
