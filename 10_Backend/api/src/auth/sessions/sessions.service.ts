import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { randomUUID, createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RequestMeta } from '../utils/request-meta.util';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface AccessTokenPayload {
  sub: string;
  email: string;
  role: string;
}

interface RefreshTokenPayload {
  sub: string;
  sid: string;
}

function hashRefreshToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * Owns session lifecycle: creation at login, refresh-token rotation with
 * single-use enforcement, replay detection, and revocation (logout /
 * logout-all). A Session row IS the refresh token record � see
 * prisma/schema.prisma for field rationale.
 *
 * Refresh-token hashes use SHA-256, not bcrypt. bcrypt silently truncates
 * input at 72 bytes; our refresh tokens are signed JWTs (~180+ chars) whose
 * early payload (sub, sid) is identical across rotations, with only the
 * iat/exp claims near the end differing � meaning bcrypt would compare the
 * same 72-byte prefix for every rotation of a session and could not tell
 * an old, rotated-out token apart from the current one. The refresh token
 * is already a high-entropy, signed value (unlike a password), so it does
 * not need bcrypt's salting/slowness � SHA-256 is both correct and
 * sufficient here, consistent with TokensService's approach for
 * email-verification and password-reset tokens.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  private signAccessToken(payload: AccessTokenPayload): string {
    return this.jwt.sign(payload, {
      secret: this.config.get<string>('JWT_SECRET'),
      expiresIn: this.config.get<string>('JWT_EXPIRES', '15m'),
    } as any);
  }

  private signRefreshToken(payload: RefreshTokenPayload): string {
    return this.jwt.sign(payload, {
      secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES', '30d'),
    } as any);
  }

  private refreshExpiryDate(): Date {
    const raw = this.config.get<string>('JWT_REFRESH_EXPIRES', '30d');
    const match = /^(\d+)([smhd])$/.exec(raw);
    const amount = match ? parseInt(match[1], 10) : 30;
    const unit = match ? match[2] : 'd';
    const msPerUnit: Record<string, number> = {
      s: 1000,
      m: 60_000,
      h: 3_600_000,
      d: 86_400_000,
    };
    return new Date(Date.now() + amount * (msPerUnit[unit] ?? 86_400_000));
  }

  async createSession(
    user: { id: string; email: string; role: string },
    meta: RequestMeta,
  ): Promise<TokenPair> {
    const sessionId = randomUUID();
    const refreshToken = this.signRefreshToken({
      sub: user.id,
      sid: sessionId,
    });
    const tokenHash = hashRefreshToken(refreshToken);

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        deviceName: meta.deviceName,
        browser: meta.browser,
        os: meta.os,
        ip: meta.ip,
        currentTokenHash: tokenHash,
        expiresAt: this.refreshExpiryDate(),
      },
    });

    const accessToken = this.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return { accessToken, refreshToken };
  }

  async rotate(refreshToken: string, meta: RequestMeta): Promise<TokenPair> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: true },
    });

    if (!session || session.userId !== payload.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (session.revoked || session.expiresAt < new Date()) {
      throw new UnauthorizedException(
        'Session has been revoked or has expired',
      );
    }

    const incomingHash = hashRefreshToken(refreshToken);
    const matchesCurrent = incomingHash === session.currentTokenHash;

    if (!matchesCurrent) {
      const matchesPrevious = incomingHash === session.previousTokenHash;

      if (matchesPrevious) {
        await this.prisma.session.update({
          where: { id: session.id },
          data: { revoked: true, revokedAt: new Date() },
        });
        await this.audit.log(
          'TOKEN_REPLAY_DETECTED',
          session.userId,
          { ip: meta.ip, userAgent: meta.userAgent },
          { sessionId: session.id },
        );
      }

      throw new UnauthorizedException('Invalid refresh token');
    }

    const newRefreshToken = this.signRefreshToken({
      sub: session.userId,
      sid: session.id,
    });
    const newHash = hashRefreshToken(newRefreshToken);

    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        previousTokenHash: session.currentTokenHash,
        currentTokenHash: newHash,
        lastUsedAt: new Date(),
        expiresAt: this.refreshExpiryDate(),
        deviceName: meta.deviceName,
        browser: meta.browser,
        os: meta.os,
        ip: meta.ip,
      },
    });

    const accessToken = this.signAccessToken({
      sub: session.userId,
      email: session.user.email,
      role: session.user.role,
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async revokeByRefreshToken(
    refreshToken: string,
    userId: string,
  ): Promise<void> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
    });
    if (!session || session.userId !== userId) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revoked: true, revokedAt: new Date() },
    });
  }

  async revokeAll(userId: string): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true, revokedAt: new Date() },
    });
    return result.count;
  }

  async listActive(userId: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revoked: false },
      orderBy: { lastUsedAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        browser: true,
        os: true,
        ip: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        revoked: true,
      },
    });
    return sessions;
  }
}
