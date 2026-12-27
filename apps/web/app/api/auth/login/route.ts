import {
  clientMetadataHeaders,
  completeAuth,
  noStoreJson,
  readRequestJson,
  validationMessage,
} from "@/lib/api/auth-routes";
import { nestFetch } from "@/lib/api/nest";
import { loginSchema, normalizeLogin } from "@/lib/schemas/auth";

export async function POST(request: Request): Promise<Response> {
  const body = await readRequestJson(request);
  if (body === undefined) {
    return noStoreJson(
      { message: "El cuerpo de la solicitud no es válido." },
      400,
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ message: validationMessage(parsed.error) }, 400);
  }

  try {
    const response = await nestFetch("/auth/login", {
      method: "POST",
      headers: clientMetadataHeaders(request),
      body: JSON.stringify(normalizeLogin(parsed.data)),
    });

    return completeAuth(response, 200);
  } catch {
    return noStoreJson({ message: "No pudimos contactar la API." }, 502);
  }
}
