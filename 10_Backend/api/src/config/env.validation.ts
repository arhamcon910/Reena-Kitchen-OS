import * as Joi from 'joi';

/**
 * Validates required environment variables at startup.
 * The app will fail fast with a clear error if any are missing or invalid.
 *
 * PKG-0004: HOST, LOG_LEVEL, APP_VERSION, extended NODE_ENV set.
 * PKG-0005: separate access/refresh JWT secrets+expiry, password hashing
 * rounds, account lockout thresholds.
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
  JWT_EXPIRES: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRES: Joi.string().default('30d'),

  PASSWORD_ROUNDS: Joi.number().min(12).default(12),
  LOCK_MINUTES: Joi.number().default(15),
  MAX_LOGIN_ATTEMPTS: Joi.number().default(5),

  CORS_ORIGIN: Joi.string().default('*'),

  THROTTLE_TTL: Joi.number().default(60),
  THROTTLE_LIMIT: Joi.number().default(100),

  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .default('info'),
}).unknown(true);
