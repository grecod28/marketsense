import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

export * from "./generated/prisma/client.ts";

export type DatabaseClient = PrismaClient;

/**
 * Builds a Prisma client wired to PostgreSQL through the `pg` driver adapter.
 *
 * The connection string is read from `DATABASE_URL` when not provided, so the
 * caller (the Nest `PrismaService`, a script or a test) owns the lifecycle:
 * nothing connects at import time and a missing variable fails loudly instead
 * of silently opening a connection to the wrong place.
 */
export function createPrismaClient(
  connectionString: string | undefined = process.env.DATABASE_URL,
): PrismaClient {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not defined: the database client cannot be created",
    );
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
}
