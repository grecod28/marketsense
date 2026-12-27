import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { getJwtSessionId } from "../auth/jwt";
import { setAuthCookies } from "../auth/session";
import type { AuthResponse, AuthenticatedUser } from "@/types/auth";
import { readJsonBody } from "./nest";

export const NO_STORE_HEADERS = {
  "cache-control": "no-store",
} as const;

export function noStoreJson(payload: unknown, status = 200): NextResponse {
  return NextResponse.json(payload, {
    status,
    headers: NO_STORE_HEADERS,
  });
}

export function noContent(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: NO_STORE_HEADERS,
  });
}

/** Reads and parses a JSON request body, returning `undefined` when invalid. */
export async function readRequestJson(
  request: Request,
): Promise<unknown | undefined> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** First validation message, matching the API's error payload shape. */
export function validationMessage(error: ZodError): string {
  return error.issues[0]?.message ?? "Revisá los datos ingresados.";
}

/** Forwards client metadata so the API records the real session origin. */
export function clientMetadataHeaders(request: Request): Headers {
  const headers = new Headers({ "content-type": "application/json" });

  const userAgent = request.headers.get("user-agent");
  if (userAgent) {
    headers.set("user-agent", userAgent);
  }

  const forwardedFor =
    request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
  if (forwardedFor) {
    headers.set("x-forwarded-for", forwardedFor);
  }

  return headers;
}

/**
 * Persists the token pair from a successful register/login in `HttpOnly`
 * cookies and returns only the public user to the browser.
 */
export async function completeAuth(
  response: Response,
  requestedStatus: number,
): Promise<NextResponse> {
  const payload = await readJsonBody(response);

  if (!response.ok) {
    return noStoreJson(
      payload ?? { message: "No pudimos completar la solicitud." },
      response.status,
    );
  }

  const auth = payload as AuthResponse;
  await setAuthCookies(auth);

  const user: AuthenticatedUser = {
    ...auth.user,
    sessionId: getJwtSessionId(auth.accessToken) ?? "",
  };

  return noStoreJson({ user, expiresIn: auth.expiresIn }, requestedStatus);
}

/** Forwards a Nest response to the browser as JSON, preserving its status. */
export async function forwardJson(response: Response): Promise<NextResponse> {
  const payload = await readJsonBody(response);
  return noStoreJson(payload ?? null, response.status);
}
