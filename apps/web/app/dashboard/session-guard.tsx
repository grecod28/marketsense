"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/use-auth";

/**
 * Client-side counterpart of `requireUser()`: keeps the dashboard closed when
 * the session expires after the initial server render (for example, when
 * another tab revoked it).
 */
export function SessionGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data, isPending, isError } = useSession();

  const signedOut = !isPending && (isError || !data?.user);

  useEffect(() => {
    if (signedOut) {
      router.replace("/login");
      router.refresh();
    }
  }, [router, signedOut]);

  if (signedOut) {
    return null;
  }

  return children;
}
