"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  login,
  logout,
  register,
  revokeAllSessions,
  revokeSession,
} from "@/lib/api/auth";
import { authKeys } from "@/lib/api/query-keys";
import {
  sessionQueryOptions,
  sessionsQueryOptions,
} from "@/lib/api/query-options";
import type {
  AuthResult,
  AuthenticatedUser,
  SessionResponse,
} from "@/types/auth";

/** Full session query state (user, loading and error flags). */
export function useSession() {
  return useQuery(sessionQueryOptions);
}

/** Current user or `null` when anonymous. */
export function useUser(): AuthenticatedUser | null {
  const { data } = useSession();
  return data?.user ?? null;
}

export function useSessions() {
  return useQuery(sessionsQueryOptions);
}

function useAuthSuccess() {
  const queryClient = useQueryClient();

  return (result: AuthResult) => {
    const session: SessionResponse = { user: result.user };
    queryClient.setQueryData(authKeys.session(), session);
    void queryClient.invalidateQueries({ queryKey: authKeys.sessions() });
  };
}

export function useLogin() {
  const onSuccess = useAuthSuccess();
  return useMutation({ mutationFn: login, onSuccess });
}

export function useRegister() {
  const onSuccess = useAuthSuccess();
  return useMutation({ mutationFn: register, onSuccess });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData<SessionResponse>(authKeys.session(), {
        user: null,
      });
      queryClient.removeQueries({ queryKey: authKeys.sessions() });
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: revokeSession,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.sessions() });
    },
  });
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: revokeAllSessions,
    onSuccess: () => {
      queryClient.setQueryData<SessionResponse>(authKeys.session(), {
        user: null,
      });
      queryClient.removeQueries({ queryKey: authKeys.sessions() });
    },
  });
}
