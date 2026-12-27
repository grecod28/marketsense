import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { LogoutButton } from "./logout-button";
import { SessionGuard } from "./session-guard";
import { SessionsPanel } from "./sessions-panel";

export const metadata: Metadata = {
  title: "Panel",
};

export default async function DashboardPage() {
  const user = await requireUser();

  return (
    <SessionGuard>
      <main className="mx-auto flex min-h-svh w-full max-w-3xl flex-col gap-6 p-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Hola, {user.name}
            </h1>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
          <LogoutButton />
        </header>

        <SessionsPanel />
      </main>
    </SessionGuard>
  );
}
