import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { verify } from 'argon2';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../database/prisma.service.js';
import { AuthService } from './auth.service.js';
import {
  createRefreshToken,
  hashRefreshSecret,
  parseRefreshToken,
} from './session-token.js';

const configValues: Record<string, string> = {
  JWT_ACCESS_TTL: '600',
  AUTH_REFRESH_TTL_DAYS: '7',
};

const config = {
  get: vi.fn((key: string, fallback: unknown) => configValues[key] ?? fallback),
} as unknown as ConfigService;

const jwtMock = {
  signAsync: vi.fn(
    async (
      payload: { sub: string; sid: string },
      options: { expiresIn: number },
    ) => `access.${payload.sub}.${payload.sid}.${options.expiresIn}`,
  ),
};
const jwt = jwtMock as unknown as JwtService;

const prismaMock = {
  client: {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    session: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
    },
  },
};

const prisma = prismaMock as unknown as PrismaService;

const user = {
  id: '8f7c4e50-6e2c-4a0b-9b7b-0e1a0e6d1a11',
  email: 'ana@example.com',
  name: 'Ana',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

function activeSession(
  sessionId: string,
  userOverrides: Partial<typeof user> = {},
) {
  const issued = createRefreshToken(sessionId);
  return {
    issued,
    session: {
      id: sessionId,
      userId: user.id,
      refreshTokenHash: issued.tokenHash,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      user: { ...user, ...userOverrides },
    },
  };
}

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(prisma, jwt, config);
    jwtMock.signAsync.mockImplementation(
      async (
        payload: { sub: string; sid: string },
        options: { expiresIn: number },
      ) => `access.${payload.sub}.${payload.sid}.${options.expiresIn}`,
    );
  });

  describe('register', () => {
    it('hashes the password, opens a session and returns tokens', async () => {
      prismaMock.client.user.create.mockResolvedValue(user);
      prismaMock.client.session.create.mockResolvedValue({});

      const result = await service.register(
        { email: 'ana@example.com', password: 'supersecret', name: 'Ana' },
        { userAgent: 'vitest', ipAddress: '127.0.0.1' },
      );

      const createArgs = prismaMock.client.user.create.mock.calls[0]?.[0] as {
        data: { email: string; passwordHash: string; name: string };
      };
      expect(createArgs.data.email).toBe('ana@example.com');
      expect(createArgs.data.passwordHash).not.toBe('supersecret');
      await expect(
        verify(createArgs.data.passwordHash, 'supersecret'),
      ).resolves.toBe(true);

      const sessionArgs = prismaMock.client.session.create.mock
        .calls[0]?.[0] as {
        data: {
          id: string;
          userId: string;
          refreshTokenHash: string;
          expiresAt: Date;
          userAgent: string | null;
          ipAddress: string | null;
        };
      };
      expect(sessionArgs.data.userId).toBe(user.id);
      expect(sessionArgs.data.refreshTokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(sessionArgs.data.userAgent).toBe('vitest');
      expect(sessionArgs.data.ipAddress).toBe('127.0.0.1');
      const days =
        (sessionArgs.data.expiresAt.getTime() - Date.now()) /
        (24 * 60 * 60 * 1000);
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThan(7.1);

      expect(result).toMatchObject({
        tokenType: 'Bearer',
        expiresIn: 600,
        user,
      });
      expect(result.accessToken).toContain(sessionArgs.data.id);
      expect(parseRefreshToken(result.refreshToken)?.sessionId).toBe(
        sessionArgs.data.id,
      );
    });

    it('maps a unique constraint violation to 409', async () => {
      prismaMock.client.user.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.register(
          { email: 'ana@example.com', password: 'supersecret', name: 'Ana' },
          {},
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prismaMock.client.session.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    async function storedUser() {
      prismaMock.client.user.create.mockResolvedValue(user);
      prismaMock.client.session.create.mockResolvedValue({});
      await service.register(
        { email: 'ana@example.com', password: 'supersecret', name: 'Ana' },
        {},
      );
      const createArgs = prismaMock.client.user.create.mock.calls[0]?.[0] as {
        data: { passwordHash: string };
      };
      return { ...user, passwordHash: createArgs.data.passwordHash };
    }

    it('returns fresh tokens when the password matches', async () => {
      const hash = await storedUser();
      prismaMock.client.user.findUnique.mockResolvedValue(hash);

      const result = await service.login(
        { email: 'ana@example.com', password: 'supersecret' },
        { userAgent: 'curl', ipAddress: '10.0.0.2' },
      );

      expect(result.tokenType).toBe('Bearer');
      expect(result.user).toEqual(user);
      expect(result.refreshToken).toBeTruthy();
      expect(prismaMock.client.session.create).toHaveBeenCalledTimes(2);
    });

    it('rejects an unknown email with a generic 401', async () => {
      prismaMock.client.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login(
          { email: 'nobody@example.com', password: 'whatever' },
          {},
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prismaMock.client.session.create).not.toHaveBeenCalled();
    });

    it('rejects a wrong password', async () => {
      const hash = await storedUser();
      prismaMock.client.user.findUnique.mockResolvedValue(hash);

      await expect(
        service.login(
          { email: 'ana@example.com', password: 'wrong-password' },
          {},
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prismaMock.client.session.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('refresh', () => {
    it('rotates the refresh token and issues a new access token', async () => {
      const sessionId = '3a2f5e10-1111-4222-8333-444455556666';
      const { issued, session } = activeSession(sessionId);
      prismaMock.client.session.findUnique.mockResolvedValue(session);
      prismaMock.client.session.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.refresh(issued.token);

      expect(result.refreshToken).not.toBe(issued.token);
      expect(parseRefreshToken(result.refreshToken)?.sessionId).toBe(sessionId);
      expect(result.accessToken).toContain(sessionId);
      expect(result.expiresIn).toBe(600);

      const updateArgs = prismaMock.client.session.updateMany.mock
        .calls[0]?.[0] as {
        where: { id: string; refreshTokenHash: string };
        data: { refreshTokenHash: string };
      };
      expect(updateArgs.where.id).toBe(sessionId);
      expect(updateArgs.where.refreshTokenHash).toBe(issued.tokenHash);
      expect(updateArgs.data.refreshTokenHash).not.toBe(issued.tokenHash);
    });

    it('revokes the session when an old or forged token is presented', async () => {
      const sessionId = '3a2f5e10-1111-4222-8333-444455556666';
      const { issued, session } = activeSession(sessionId);
      const rotatedAway = createRefreshToken(sessionId);
      prismaMock.client.session.findUnique.mockResolvedValue(session);
      prismaMock.client.session.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.refresh(rotatedAway.token)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(prismaMock.client.session.updateMany).toHaveBeenCalledWith({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: expect.any(Date), updatedAt: expect.any(Date) },
      });
      expect(rotatedAway.tokenHash).not.toBe(
        hashRefreshSecret(parseRefreshToken(issued.token)?.secret ?? ''),
      );
    });

    it('rejects malformed tokens without querying the database', async () => {
      await expect(service.refresh('garbage')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.client.session.findUnique).not.toHaveBeenCalled();
    });

    it('rejects revoked sessions', async () => {
      const sessionId = '3a2f5e10-1111-4222-8333-444455556666';
      const { issued, session } = activeSession(sessionId);
      prismaMock.client.session.findUnique.mockResolvedValue({
        ...session,
        revokedAt: new Date(),
      });

      await expect(service.refresh(issued.token)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.client.session.updateMany).not.toHaveBeenCalled();
    });

    it('rejects expired sessions', async () => {
      const sessionId = '3a2f5e10-1111-4222-8333-444455556666';
      const { issued, session } = activeSession(sessionId);
      prismaMock.client.session.findUnique.mockResolvedValue({
        ...session,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(service.refresh(issued.token)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('revokes the session when a concurrent rotation already changed the hash', async () => {
      const sessionId = '3a2f5e10-1111-4222-8333-444455556666';
      const { issued, session } = activeSession(sessionId);
      prismaMock.client.session.findUnique.mockResolvedValue(session);
      prismaMock.client.session.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(service.refresh(issued.token)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.client.session.updateMany).toHaveBeenCalledTimes(2);
      expect(prismaMock.client.session.updateMany).toHaveBeenLastCalledWith({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: expect.any(Date), updatedAt: expect.any(Date) },
      });
    });
  });

  describe('session management', () => {
    it('revokes only the current user session on logout', async () => {
      prismaMock.client.session.updateMany.mockResolvedValue({ count: 1 });

      await service.logout(user.id, 'session-1');

      expect(prismaMock.client.session.updateMany).toHaveBeenCalledWith({
        where: { id: 'session-1', userId: user.id, revokedAt: null },
        data: { revokedAt: expect.any(Date), updatedAt: expect.any(Date) },
      });
    });

    it('lists active sessions of the user marking the current one', async () => {
      const sessions = [
        {
          id: 'session-1',
          userAgent: 'curl',
          ipAddress: '127.0.0.1',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          lastUsedAt: new Date('2026-01-02T00:00:00.000Z'),
          expiresAt: new Date('2026-02-01T00:00:00.000Z'),
        },
        {
          id: 'session-2',
          userAgent: 'firefox',
          ipAddress: '10.0.0.5',
          createdAt: new Date('2026-01-03T00:00:00.000Z'),
          lastUsedAt: new Date('2026-01-03T00:00:00.000Z'),
          expiresAt: new Date('2026-02-02T00:00:00.000Z'),
        },
      ];
      prismaMock.client.session.findMany.mockResolvedValue(sessions);

      const result = await service.listSessions(user.id, 'session-2');

      expect(result).toEqual([
        { ...sessions[0], current: false },
        { ...sessions[1], current: true },
      ]);
      expect(prismaMock.client.session.findMany).toHaveBeenCalledWith({
        where: {
          userId: user.id,
          revokedAt: null,
          expiresAt: { gt: expect.any(Date) },
        },
        orderBy: { lastUsedAt: 'desc' },
        select: {
          id: true,
          userAgent: true,
          ipAddress: true,
          createdAt: true,
          lastUsedAt: true,
          expiresAt: true,
        },
      });
    });

    it('revokes a session owned by the user or reports 404', async () => {
      prismaMock.client.session.updateMany.mockResolvedValueOnce({ count: 1 });
      await expect(
        service.revokeSession(user.id, 'session-2'),
      ).resolves.toBeUndefined();

      prismaMock.client.session.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        service.revokeSession(user.id, 'foreign-session'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('revokes every active session of the user', async () => {
      prismaMock.client.session.updateMany.mockResolvedValue({ count: 3 });

      await expect(service.revokeAllSessions(user.id)).resolves.toEqual({
        revoked: 3,
      });
      expect(prismaMock.client.session.updateMany).toHaveBeenCalledWith({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: expect.any(Date), updatedAt: expect.any(Date) },
      });
    });
  });
});
