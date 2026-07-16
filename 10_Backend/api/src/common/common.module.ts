import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigService } from '../config/app-config.service';
import { createPinoConfig } from '../config/logger/pino-logger.config';

/**
 * CommonModule � shared utilities, guards, interceptors, decorators.
 * Marked @Global so it is available without importing everywhere.
 *
 * Registers:
 * - Global rate limiting via @nestjs/throttler (PKG-0003).
 * - AppConfigService � typed configuration access (PKG-0004).
 * - LoggerModule (nestjs-pino) � structured logging (PKG-0004).
 *
 * Business logic added Sprint S002+.
 */
@Global()
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: config.get<number>('app.throttleTtl', 60) * 1000,
            limit: config.get<number>('app.throttleLimit', 100),
          },
        ],
      }),
    }),
    LoggerModule.forRootAsync({
      useFactory: createPinoConfig,
    }),
  ],
  providers: [
    AppConfigService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  exports: [AppConfigService],
})
export class CommonModule {}
