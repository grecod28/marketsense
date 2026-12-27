"use client";

import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/errors";
import { authKeys } from "@/lib/api/query-keys";
import type { SessionResponse } from "@/types/auth";

type ProvidersProps = {
  initialSession: SessionResponse;
  children: ReactNode;
};

export function Providers({ initialSession, children }: ProvidersProps) {
  // One client per browser session; never share it between requests.
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      queryCache: new QueryCache({
        onError: (error) => {
          // Any authenticated query answering 401 means the session is gone;
          // clearing it lets `SessionGuard` redirect to `/login`.
          if (error instanceof ApiError && error.status === 401) {
            client.setQueryData<SessionResponse>(authKeys.session(), {
              user: null,
            });
          }
        },
      }),
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          retry: (failureCount, error) => {
            if (
              error instanceof ApiError &&
              error.status >= 400 &&
              error.status < 500
            ) {
              return false;
            }
            return failureCount < 2;
          },
        },
        mutations: {
          retry: false,
        },
      },
    });

    // Hydrate the session fetched by the root layout so the UI does not flash
    // an anonymous state before the first client query resolves.
    client.setQueryData(authKeys.session(), initialSession);

    return client;
  });

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
