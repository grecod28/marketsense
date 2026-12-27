import type {
  AuthResult,
  LoginInput,
  RegisterInput,
  RevokeAllSessionsResponse,
  SessionInfo,
  SessionResponse,
} from "@/types/auth";
import { apiFetch } from "./client";

const AUTH_BASE = "/api/auth";

export function fetchSession(): Promise<SessionResponse> {
  return apiFetch<SessionResponse>(`${AUTH_BASE}/session`);
}

export function login(input: LoginInput): Promise<AuthResult> {
  return apiFetch<AuthResult>(`${AUTH_BASE}/login`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function register(input: RegisterInput): Promise<AuthResult> {
  return apiFetch<AuthResult>(`${AUTH_BASE}/register`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function logout(): Promise<void> {
  await apiFetch<null>(`${AUTH_BASE}/logout`, { method: "POST" });
}

export function fetchSessions(): Promise<SessionInfo[]> {
  return apiFetch<SessionInfo[]>(`${AUTH_BASE}/sessions`);
}

export async function revokeSession(id: string): Promise<void> {
  await apiFetch<null>(`${AUTH_BASE}/sessions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function revokeAllSessions(): Promise<RevokeAllSessionsResponse> {
  return apiFetch<RevokeAllSessionsResponse>(`${AUTH_BASE}/sessions`, {
    method: "DELETE",
  });
}
