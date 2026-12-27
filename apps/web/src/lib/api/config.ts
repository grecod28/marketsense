/**
 * Server-side base URL of the NestJS API.
 *
 * This module must only be imported from server code (Server Components, Route
 * Handlers, Proxy). The browser talks to the BFF under `/api/*` instead.
 */
const DEFAULT_API_URL = "http://localhost:3003";

export function getApiUrl(): string {
  const configured = process.env.API_URL?.trim();
  const base =
    configured && configured.length > 0 ? configured : DEFAULT_API_URL;
  return base.replace(/\/+$/, "");
}
