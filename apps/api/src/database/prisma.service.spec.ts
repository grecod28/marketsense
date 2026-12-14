import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({
  $connect: vi.fn(),
  $disconnect: vi.fn(),
  $queryRaw: vi.fn(),
}));

vi.mock('@repo/database', () => ({
  createPrismaClient: vi.fn(() => client),
}));

const { PrismaService } = await import('./prisma.service.js');

describe('PrismaService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens the connection when the module initialises', async () => {
    const service = new PrismaService();

    await service.onModuleInit();

    expect(client.$connect).toHaveBeenCalledOnce();
  });

  it('closes the connection when the module is destroyed', async () => {
    const service = new PrismaService();

    await service.onModuleDestroy();

    expect(client.$disconnect).toHaveBeenCalledOnce();
  });

  it('pings the database with a round trip', async () => {
    const service = new PrismaService();

    await service.ping();

    expect(client.$queryRaw).toHaveBeenCalledOnce();
  });
});
