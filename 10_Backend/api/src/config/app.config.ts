import { registerAs } from '@nestjs/config';

/**
 * Core application configuration � host, port, environment, version.
 * Access via ConfigService.get("app.port") etc., or the typed
 * AppConfigService for ergonomic access.
 */
export default registerAs('app', () => ({
  host: process.env.HOST || '0.0.0.0',
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  version: process.env.APP_VERSION || '1.0.0',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  throttleTtl: parseInt(process.env.THROTTLE_TTL || '60', 10),
  throttleLimit: parseInt(process.env.THROTTLE_LIMIT || '100', 10),
}));
