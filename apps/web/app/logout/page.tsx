"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { logout } from "@/lib/api/auth";
import { authKeys } from "@/lib/api/query-keys";

/**
 * Ends the session as soon as the page mounts, then sends the user to `/login`.
 * The dashboard also offers a button that does the same without leaving the
 * page first.
 */
export default function LogoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        await logout();
      } catch {
        // Even if the API is unreachable the local cookies are cleared.
      }

      queryClient.setQueryData(authKeys.session(), { user: null });
      queryClient.removeQueries({ queryKey: authKeys.sessions() });

      if (active) {
        router.replace("/login");
        router.refresh();
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [queryClient, router]);

  return (
    <main className="flex min-h-svh items-center justify-center">
      <p className="text-sm text-muted-foreground">Cerrando sesión…</p>
    </main>
  );
}
