import {
  Injectable,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { SessionsService } from './sessions/sessions.service';
import { TokensService } from './tokens/tokens.service';
import { AuditService } from './audit/audit.service';
import { RequestMeta } from './utils/request-meta.util';

export type SafeUser = Omit<User, 'password'>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    private readonly sessions: SessionsService,
    private readonly tokens: TokensService,
    private readonly audit: AuditService,
  ) {}

  private get passwordRounds(): number {
    return this.configService.get<number>('PASSWORD_ROUNDS', 12);
  }

  private get maxLoginAttempts(): number {
    return this.configService.get<number>('MAX_LOGIN_ATTEMPTS', 5);
  }

  private get lockMinutes(): number {
    return this.configService.get<number>('LOCK_MINUTES', 15);
  }

  private sanitize(user: User): SafeUser {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...safe } = user;
    return safe;
  }

  async register(dto: RegisterDto, meta: RequestMeta) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const hashed = await bcrypt.hash(dto.password, this.passwordRounds);
    const user = await this.usersService.create({
      email: dto.email,
      password: hashed,
      name: dto.name,
    });

    await this.tokens.createEmailVerificationToken(user.id);
    await this.audit.log('REGISTER', user.id, meta);
    await this.audit.log('EMAIL_VERIFICATION_REQUESTED', user.id, meta);

    const tokenPair = await this.sessions.createSession(
      { id: user.id, email: user.email, role: user.role },
      meta,
    );

    return { ...tokenPair, user: this.sanitize(user) };
  }

  /**
   * Used by LocalStrategy. Handles account lockout: a locked account is
   * rejected before password comparison; a wrong password increments the
   * failure counter and locks the account once MAX_LOGIN_ATTEMPTS is hit;
   * a correct password resets the counter and lock state. Returns the
   * freshly updated record (not the pre-update snapshot) so lastLoginAt
   * and the reset attempt/lock fields are accurate in the response.
   */
  async validateUser(
    email: string,
    password: string,
    meta: RequestMeta,
  ): Promise<SafeUser | null> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return null;

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.audit.log('LOGIN_FAILED', user.id, meta, {
        reason: 'account_locked',
      });
      throw new ForbiddenException(
        `Account is locked. Try again after ${user.lockedUntil.toISOString()}`,
      );
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= this.maxLoginAttempts;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + this.lockMinutes * 60_000)
            : null,
        },
      });

      if (shouldLock) {
        await this.audit.log('ACCOUNT_LOCKED', user.id, meta, { attempts });
      }
      await this.audit.log('LOGIN_FAILED', user.id, meta, { attempts });

      return null;
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    return this.sanitize(updated);
  }

  async login(user: SafeUser, meta: RequestMeta) {
    const tokenPair = await this.sessions.createSession(
      { id: user.id, email: user.email, role: user.role },
      meta,
    );
    await this.audit.log('LOGIN_SUCCESS', user.id, meta);
    return { ...tokenPair, user };
  }

  async refresh(refreshToken: string, meta: RequestMeta) {
    return this.sessions.rotate(refreshToken, meta);
  }

  async logout(refreshToken: string, userId: string, meta: RequestMeta) {
    await this.sessions.revokeByRefreshToken(refreshToken, userId);
    await this.audit.log('LOGOUT', userId, meta);
    return { message: 'Logged out' };
  }

  async logoutAll(userId: string, meta: RequestMeta) {
    const count = await this.sessions.revokeAll(userId);
    await this.audit.log('LOGOUT_ALL', userId, meta, {
      sessionsRevoked: count,
    });
    return { message: `Logged out of ${count} session(s)` };
  }

  async verifyEmail(token: string, meta: RequestMeta) {
    const userId = await this.tokens.consumeEmailVerificationToken(token);
    await this.prisma.user.update({
      where: { id: userId },
      data: { isEmailVerified: true },
    });
    await this.audit.log('EMAIL_VERIFIED', userId, meta);
    return { message: 'Email verified' };
  }

  async resendVerification(userId: string, meta: RequestMeta) {
    const user = await this.usersService.findById(userId);
    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }
    await this.tokens.createEmailVerificationToken(userId);
    await this.audit.log('EMAIL_VERIFICATION_REQUESTED', userId, meta);
    return { message: 'Verification email sent' };
  }

  /**
   * Always returns the same generic message regardless of whether the
   * email exists, to avoid leaking which addresses are registered.
   */
  async forgotPassword(email: string, meta: RequestMeta) {
    const user = await this.usersService.findByEmail(email);
    if (user) {
      await this.tokens.createPasswordResetToken(user.id);
      await this.audit.log('PASSWORD_RESET_REQUESTED', user.id, meta);
    }
    return {
      message: 'If that email is registered, a reset link has been sent',
    };
  }

  /** Resetting a password also revokes every active session for the account. */
  async resetPassword(token: string, newPassword: string, meta: RequestMeta) {
    const userId = await this.tokens.consumePasswordResetToken(token);
    const hashed = await bcrypt.hash(newPassword, this.passwordRounds);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashed },
    });
    await this.sessions.revokeAll(userId);
    await this.audit.log('PASSWORD_RESET_COMPLETED', userId, meta);

    return { message: 'Password has been reset. Please log in again.' };
  }

  async me(userId: string): Promise<SafeUser> {
    const user = await this.usersService.findById(userId);
    return this.sanitize(user);
  }

  async listSessions(userId: string) {
    return this.sessions.listActive(userId);
  }
}
