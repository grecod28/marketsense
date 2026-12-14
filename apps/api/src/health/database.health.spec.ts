import { Test, type TestingModule } from '@nestjs/testing';
import { TerminusModule } from '@nestjs/terminus';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { DatabaseHealthIndicator } from './database.health.js';

const prisma = vi.hoisted(() => ({ ping: vi.fn() }));

vi.mock('@repo/database', () => ({
  createPrismaClient: vi.fn(() => ({})),
}));

describe('DatabaseHealthIndicator', () => {
  let indicator: DatabaseHealthIndicator;

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [TerminusModule],
      providers: [
        DatabaseHealthIndicator,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    indicator = moduleRef.get(DatabaseHealthIndicator);
  });

  it('reports the database as up when the ping succeeds', async () => {
    prisma.ping.mockResolvedValueOnce(undefined);

    await expect(indicator.check('database')).resolves.toMatchObject({
      database: { status: 'up' },
    });
  });

  it('reports the database as down with the failure message', async () => {
    prisma.ping.mockRejectedValueOnce(new Error('connection refused'));

    await expect(indicator.check('database')).resolves.toMatchObject({
      database: { status: 'down', message: 'connection refused' },
    });
  });
});
