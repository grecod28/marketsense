import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hash, argon2id, verify } from 'argon2';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service.js';
import type {
  AccessTokenPayload,
  AuthResponse,
  PublicUser,
  SessionInfo,
  SessionMetadata,
  TokenPair,
} from './auth.types.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import {
  createRefreshToken,
  parseRefreshToken,
  refreshTokenMatches,
  rotateRefreshToken,
} from './session-token.js';

const DEFAULT_ACCESS_TTL_SECONDS = 900;
const DEFAULT_REFRESH_TTL_DAYS = 30;
const USER_AGENT_MAX_LENGTH = 512;
const IP_ADDRESS_MAX_LENGTH = 45;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function truncate(
  value: string | null | undefined,
  max: number,
): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed.slice(0, max);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(
    dto: RegisterDto,
    metadata: SessionMetadata,
  ): Promise<AuthResponse> {
    const passwordHash = await hash(dto.password, { type: argon2id });

    let user: PublicUser;
    try {
      user = await this.prisma.client.user.create({
        data: {
          email: dto.email,
          passwordHash,
          name: dto.name,
        },
        select: { id: true, email: true, name: true, createdAt: true },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }

    return this.openSession(user, metadata);
  }

  async login(dto: LoginDto, metadata: SessionMetadata): Promise<AuthResponse> {
    const user = await this.prisma.client.user.findUnique({
      where: { email: dto.email },
    });

    const passwordMatches =
      user !== null &&
      (await this.verifyPassword(user.passwordHash, dto.password));
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.openSession(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
      },
      metadata,
    );
  }

  /**
   * Rotates the refresh token of an active session.
   *
   * Presenting a token that does not match the stored hash means an old
   * (already rotated) token was replayed or the token was forged, so the whole
   * session is revoked instead of just rejecting the request.
   */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.client.session.findUnique({
      where: { id: parsed.sessionId },
      include: {
        user: {
          select: { id: true, email: true, name: true, createdAt: true },
        },
      },
    });
    const now = new Date();

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= now.getTime()
    ) {
      throw new UnauthorizedException('Session is expired or revoked');
    }

    if (!refreshTokenMatches(parsed.secret, session.refreshTokenHash)) {
      await this.revokeSessionRow(session.id, now);
      throw new UnauthorizedException(
        'Refresh token reuse detected; session revoked',
      );
    }

    const rotated = rotateRefreshToken(session.id);
    // Conditional on the old hash so two concurrent refreshes cannot both
    // succeed: the loser sees count 0 and burns the session.
    const { count } = await this.prisma.client.session.updateMany({
      where: {
        id: session.id,
        userId: session.userId,
        refreshTokenHash: session.refreshTokenHash,
        revokedAt: null,
      },
      data: {
        refreshTokenHash: rotated.tokenHash,
        lastUsedAt: now,
        updatedAt: now,
      },
    });

    if (count !== 1) {
      await this.revokeSessionRow(session.id, now);
      throw new UnauthorizedException(
        'Refresh token reuse detected; session revoked',
      );
    }

    const tokens = await this.signTokens(session.user, session.id);
    return { ...tokens, refreshToken: rotated.token };
  }

  async logout(userId: string, sessionId: string): Promise<void> {
    const now = new Date();
    await this.prisma.client.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: now, updatedAt: now },
    });
  }

  async listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<SessionInfo[]> {
    const sessions = await this.prisma.client.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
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

    return sessions.map((session) => ({
      ...session,
      current: session.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const now = new Date();
    const { count } = await this.prisma.client.session.updateMany({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now, updatedAt: now },
    });

    if (count === 0) {
      throw new NotFoundException('Session not found');
    }
  }

  async revokeAllSessions(userId: string): Promise<{ revoked: number }> {
    const now = new Date();
    const { count } = await this.prisma.client.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now, updatedAt: now },
    });
    return { revoked: count };
  }

  private async openSession(
    user: PublicUser,
    metadata: SessionMetadata,
  ): Promise<AuthResponse> {
    const issued = createRefreshToken();
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + this.refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    await this.prisma.client.session.create({
      data: {
        id: issued.sessionId,
        userId: user.id,
        refreshTokenHash: issued.tokenHash,
        userAgent: truncate(metadata.userAgent, USER_AGENT_MAX_LENGTH),
        ipAddress: truncate(metadata.ipAddress, IP_ADDRESS_MAX_LENGTH),
        expiresAt,
        lastUsedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    });

    const tokens = await this.signTokens(user, issued.sessionId);
    return { ...tokens, refreshToken: issued.token, user };
  }

  private async revokeSessionRow(sessionId: string, now: Date): Promise<void> {
    await this.prisma.client.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: now, updatedAt: now },
    });
  }

  private async signTokens(
    user: PublicUser,
    sessionId: string,
  ): Promise<Omit<TokenPair, 'refreshToken'>> {
    const expiresIn = this.accessTtlSeconds;
    const payload: AccessTokenPayload = {
      sub: user.id,
      sid: sessionId,
      email: user.email,
      jti: randomUUID(),
    };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
    };
  }

  private async verifyPassword(
    passwordHash: string,
    password: string,
  ): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }

  private get accessTtlSeconds(): number {
    const value = Number(
      this.config.get<string | number>(
        'JWT_ACCESS_TTL',
        DEFAULT_ACCESS_TTL_SECONDS,
      ),
    );
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error('JWT_ACCESS_TTL must be a positive integer (seconds)');
    }
    return value;
  }

  private get refreshTtlDays(): number {
    const value = Number(
      this.config.get<string | number>(
        'AUTH_REFRESH_TTL_DAYS',
        DEFAULT_REFRESH_TTL_DAYS,
      ),
    );
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(
        'AUTH_REFRESH_TTL_DAYS must be a positive integer (days)',
      );
    }
    return value;
  }
}
