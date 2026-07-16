import { registerAs } from '@nestjs/config';

/**
 * Logging configuration for nestjs-pino.
 * Log level is configurable via LOG_LEVEL; format switches automatically
 * between pretty (development) and JSON (production/staging/testing).
 */
export default registerAs('logging', () => ({
  level: process.env.LOG_LEVEL || 'info',
  isProduction: process.env.NODE_ENV === 'production',
}));
