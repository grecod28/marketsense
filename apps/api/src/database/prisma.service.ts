import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { createPrismaClient, type DatabaseClient } from '@repo/database';

/**
 * Owns the Prisma client for the whole application.
 *
 * The client lives in `@repo/database` (schema, generated client and the `pg`
 * adapter wiring); this service only manages its lifecycle so Nest can open the
 * connection while booting and close it on shutdown.
 */
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  readonly client: DatabaseClient = createPrismaClient();

  async onModuleInit(): Promise<void> {
    // Fails the bootstrap when the database is unreachable instead of serving
    // requests that would fail one by one.
    await this.client.$connect();
    this.logger.log('Connected to PostgreSQL');
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }

  /** Round trip used by the health check to prove the pool can reach the server. */
  async ping(): Promise<void> {
    await this.client.$queryRaw`SELECT 1`;
  }
}
