import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { JwtStrategy } from './jwt.strategy.js';

const configMock = {
  getOrThrow: vi.fn(() => 'test-secret'),
};
const config = configMock as unknown as ConfigService;

const sessionFindUnique = vi.fn();
const prisma = {
  client: { session: { findUnique: sessionFindUnique } },
} as unknown as PrismaService;

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function activeSession(overrides: Record<string, unknown> = {}) {
  return {
    id: 'session-1',
    userId: 'user-1',
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    user: {
      id: 'user-1',
      email: 'ana@example.com',
      name: 'Ana',
      createdAt,
    },
    ...overrides,
  };
}

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(() => {
    vi.clearAllMocks();
    strategy = new JwtStrategy(config, prisma);
  });

  it('resolves the current user plus session for an active session', async () => {
    sessionFindUnique.mockResolvedValue(activeSession());

    await expect(
      strategy.validate({
        sub: 'user-1',
        sid: 'session-1',
        email: 'ana@example.com',
        jti: 'token-1',
      }),
    ).resolves.toEqual({
      id: 'user-1',
      email: 'ana@example.com',
      name: 'Ana',
      createdAt,
      sessionId: 'session-1',
    });
    expect(configMock.getOrThrow).toHaveBeenCalledWith('JWT_ACCESS_SECRET');
    expect(sessionFindUnique).toHaveBeenCalledWith({
      where: { id: 'session-1' },
      include: {
        user: {
          select: { id: true, email: true, name: true, createdAt: true },
        },
      },
    });
  });

  it('rejects payloads missing the user or session id', async () => {
    await expect(
      strategy.validate({
        sub: '',
        sid: 'session-1',
        email: 'a@b.c',
        jti: 'token-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      strategy.validate({
        sub: 'user-1',
        sid: '',
        email: 'a@b.c',
        jti: 'token-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessionFindUnique).not.toHaveBeenCalled();
  });

  it('rejects a missing session', async () => {
    sessionFindUnique.mockResolvedValue(null);

    await expect(
      strategy.validate({
        sub: 'user-1',
        sid: 'session-1',
        email: 'a@b.c',
        jti: 'token-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects revoked and expired sessions', async () => {
    sessionFindUnique.mockResolvedValueOnce(
      activeSession({ revokedAt: new Date() }),
    );
    await expect(
      strategy.validate({
        sub: 'user-1',
        sid: 'session-1',
        email: 'a@b.c',
        jti: 'token-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    sessionFindUnique.mockResolvedValueOnce(
      activeSession({ expiresAt: new Date(Date.now() - 1000) }),
    );
    await expect(
      strategy.validate({
        sub: 'user-1',
        sid: 'session-1',
        email: 'a@b.c',
        jti: 'token-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token whose subject does not own the session', async () => {
    sessionFindUnique.mockResolvedValue(activeSession());

    await expect(
      strategy.validate({
        sub: 'other-user',
        sid: 'session-1',
        email: 'a@b.c',
        jti: 'token-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
