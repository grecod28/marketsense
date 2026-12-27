import { queryOptions } from "@tanstack/react-query";
import { fetchSession, fetchSessions } from "./auth";
import { authKeys } from "./query-keys";

/**
 * Reusable query definitions. Components use the hooks in
 * `src/hooks/use-auth.ts`; Server Components or tests can use these options to
 * prefetch or seed the same cache entries.
 */
export const sessionQueryOptions = queryOptions({
  queryKey: authKeys.session(),
  queryFn: fetchSession,
  staleTime: 60_000,
});

export const sessionsQueryOptions = queryOptions({
  queryKey: authKeys.sessions(),
  queryFn: fetchSessions,
  staleTime: 15_000,
});
