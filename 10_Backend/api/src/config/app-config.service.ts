import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Typed wrapper around ConfigService for ergonomic, autocompletable access
 * to configuration values, instead of stringly-typed `config.get("app.port")`
 * calls scattered through the codebase.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly configService: ConfigService) {}

  get host(): string {
    return this.configService.get<string>('app.host', '0.0.0.0');
  }

  get port(): number {
    return this.configService.get<number>('app.port', 3000);
  }

  get nodeEnv(): string {
    return this.configService.get<string>('app.nodeEnv', 'development');
  }

  get version(): string {
    return this.configService.get<string>('app.version', '1.0.0');
  }

  get corsOrigin(): string {
    return this.configService.get<string>('app.corsOrigin', '*');
  }

  get throttleTtl(): number {
    return this.configService.get<number>('app.throttleTtl', 60);
  }

  get throttleLimit(): number {
    return this.configService.get<number>('app.throttleLimit', 100);
  }

  get databaseUrl(): string | undefined {
    return this.configService.get<string>('database.url');
  }

  get logLevel(): string {
    return this.configService.get<string>('logging.level', 'info');
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }
}
