import { registerAs } from '@nestjs/config';

/**
 * Database configuration.
 * Note: PKG-0004 does not modify Prisma or the schema � this simply
 * exposes the existing DATABASE_URL through the typed config layer.
 */
export default registerAs('database', () => ({
  url: process.env.DATABASE_URL,
}));
