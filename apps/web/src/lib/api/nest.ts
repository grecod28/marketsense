import { getApiUrl } from "./config";

export type NestRequestOptions = {
  method?: string;
  body?: BodyInit;
  headers?: HeadersInit;
  accessToken?: string;
  signal?: AbortSignal;
};

/** Low-level server-side request to the NestJS API. */
export async function nestFetch(
  path: string,
  options: NestRequestOptions = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!headers.has("accept")) {
    headers.set("accept", "application/json");
  }
  if (options.accessToken) {
    headers.set("authorization", `Bearer ${options.accessToken}`);
  }

  return fetch(`${getApiUrl()}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body,
    cache: "no-store",
    signal: options.signal ?? AbortSignal.timeout(10_000),
  });
}

/** Reads a JSON response, tolerating `204` and non-JSON error bodies. */
export async function readJsonBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
