import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersModule } from '../users/users.module';
import { SessionsService } from './sessions/sessions.service';
import { TokensService } from './tokens/tokens.service';
import { AuditService } from './audit/audit.service';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    // Base JwtModule registration provides the default JwtService used for
    // access tokens. SessionsService overrides secret/expiresIn per-call
    // (via jwt.sign(payload, { secret, expiresIn })) for refresh tokens,
    // so a second JwtModule instance is not needed.
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService): any => ({
        secret: configService.get<string>(
          'JWT_SECRET',
          'change-me-in-production',
        ),
        signOptions: {
          expiresIn: configService.get<string>('JWT_EXPIRES', '15m'),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LocalStrategy,
    JwtStrategy,
    SessionsService,
    TokensService,
    AuditService,
  ],
  exports: [AuthService, SessionsService],
})
export class AuthModule {}
