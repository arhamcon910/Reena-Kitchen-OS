import * as Joi from 'joi';

/**
 * Validates required environment variables at startup.
 * The app will fail fast with a clear error if any are missing or invalid.
 *
 * Extended in PKG-0004 with HOST, LOG_LEVEL, APP_VERSION, and support for
 * the full environment set: development, testing, staging, production.
 */
export const envValidationSchema = Joi.object({
  HOST: Joi.string().default('0.0.0.0'),
  PORT: Joi.number().default(3000),
  NODE_ENV: Joi.string()
    .valid('development', 'testing', 'staging', 'production', 'test')
    .default('development'),
  APP_VERSION: Joi.string().default('1.0.0'),

  DATABASE_URL: Joi.string().required(),
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().default('7d'),

  CORS_ORIGIN: Joi.string().default('*'),

  THROTTLE_TTL: Joi.number().default(60),
  THROTTLE_LIMIT: Joi.number().default(100),

  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .default('info'),
});
