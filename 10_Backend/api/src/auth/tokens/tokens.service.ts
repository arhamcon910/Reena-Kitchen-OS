import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { randomBytes, createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1h

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * Issues and consumes single-use, time-limited tokens for email
 * verification and password reset.
 *
 * SHA-256 (not bcrypt) is used deliberately here: these tokens are
 * high-entropy, single-use, and short-lived, so they need to be *findable*
 * by their hash (a direct DB lookup), unlike passwords or refresh tokens
 * which use bcrypt specifically for its salt + slow-hash properties.
 *
 * NOTE: there is no email-sending integration in this repo yet. Raw tokens
 * are logged (not emailed) so verification/reset can be tested end-to-end.
 * Wiring up a real mail provider is a TODO for a future package.
 */
@Injectable()
export class TokensService {
  private readonly logger = new Logger('Tokens');

  constructor(private readonly prisma: PrismaService) {}

  async createEmailVerificationToken(userId: string): Promise<string> {
    const raw = randomBytes(32).toString('hex');
    await this.prisma.emailVerificationToken.create({
      data: {
        userId,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });

    this.logger.warn(
      `Email verification token for user ${userId} (no mail provider configured � logging instead): ${raw}`,
    );
    return raw;
  }

  async consumeEmailVerificationToken(rawToken: string): Promise<string> {
    const tokenHash = hashToken(rawToken);
    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.used || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { used: true },
    });

    return record.userId;
  }

  async createPasswordResetToken(userId: string): Promise<string> {
    const raw = randomBytes(32).toString('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    this.logger.warn(
      `Password reset token for user ${userId} (no mail provider configured � logging instead): ${raw}`,
    );
    return raw;
  }

  async consumePasswordResetToken(rawToken: string): Promise<string> {
    const tokenHash = hashToken(rawToken);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.used || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { used: true },
    });

    return record.userId;
  }
}
