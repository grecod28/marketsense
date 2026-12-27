"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useRevokeAllSessions,
  useRevokeSession,
  useSessions,
} from "@/hooks/use-auth";
import { authErrorMessage } from "@/lib/api/errors";
import type { SessionInfo } from "@/types/auth";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function sessionLabel(session: SessionInfo): string {
  return session.userAgent ?? "Dispositivo desconocido";
}

export function SessionsPanel() {
  const router = useRouter();
  const sessions = useSessions();
  const revoke = useRevokeSession();
  const revokeAll = useRevokeAllSessions();

  const handleRevoke = async (session: SessionInfo) => {
    try {
      await revoke.mutateAsync(session.id);
      if (session.current) {
        router.replace("/login");
        router.refresh();
      }
    } catch {
      // Errors are surfaced by the mutation state.
    }
  };

  const handleRevokeAll = async () => {
    try {
      await revokeAll.mutateAsync();
      router.replace("/login");
      router.refresh();
    } catch {
      // Errors are surfaced by the mutation state.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sesiones activas</CardTitle>
        <CardDescription>
          Revisá desde dónde se está usando tu cuenta y revocá lo que no
          reconozcas.
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleRevokeAll}
            disabled={revokeAll.isPending}
          >
            {revokeAll.isPending ? "Revocando…" : "Revocar todas"}
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="grid gap-3">
        {sessions.isPending ? (
          <>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        ) : sessions.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {authErrorMessage(sessions.error)}
          </p>
        ) : (
          sessions.data.map((session) => (
            <div
              key={session.id}
              className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span className="truncate">{sessionLabel(session)}</span>
                  {session.current ? (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                      Esta sesión
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  IP {session.ipAddress ?? "desconocida"} · Inicio{" "}
                  {formatDate(session.createdAt)} · Último uso{" "}
                  {formatDate(session.lastUsedAt)}
                </p>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRevoke(session)}
                disabled={revoke.isPending}
              >
                Revocar
              </Button>
            </div>
          ))
        )}

        {revoke.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {authErrorMessage(revoke.error)}
          </p>
        ) : null}
        {revokeAll.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {authErrorMessage(revokeAll.error)}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
