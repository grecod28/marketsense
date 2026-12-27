/** Error thrown by the isomorphic API helpers when a request is not ok. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

type ErrorBody = {
  message?: unknown;
};

/** Turns an API error into a short Spanish message for form UIs. */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Ocurrió un error inesperado. Intentá de nuevo.";
  }

  const body = error.body as ErrorBody | null;
  const message = body && typeof body === "object" ? body.message : undefined;

  if (Array.isArray(message) && message.length > 0) {
    return String(message[0]);
  }

  switch (error.status) {
    case 400:
      return typeof message === "string"
        ? message
        : "Revisa los datos ingresados.";
    case 401:
      return "Tu sesión expiró. Volvé a iniciar sesión.";
    case 404:
      return "No encontramos ese recurso.";
    case 409:
      return "Las credenciales de sesión ya se encuentran en uso.";
    case 429:
      return "Demasiados intentos. Esperá un minuto y volvé a intentar.";
    default:
      return "No pudimos completar la solicitud. Intentá de nuevo.";
  }
}

/** Message for a failed login, where 401 means wrong credentials. */
export function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    return "Credenciales de sesión inválidas.";
  }
  return authErrorMessage(error);
}
