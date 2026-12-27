import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { PrismaService } from '../database/prisma.service.js';

/**
 * Health indicator that asks PostgreSQL for a round trip through the Prisma
 * pool. Terminus turns a rejected attempt into a `down` entry with the error
 * message, so `/health` returns 503 while the database is unreachable.
 */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicator: HealthIndicatorService,
    private readonly prisma: PrismaService,
  ) {}

  check(key = 'database') {
    return this.healthIndicator
      .check(key)
      .attempt(() => this.prisma.ping())
      .withTimeout('2s');
  }
}
