import { Params } from 'nestjs-pino';
import { IncomingMessage, ServerResponse } from 'http';
import { LevelWithSilent } from 'pino';
import { randomUUID } from 'crypto';

type ReqWithId = IncomingMessage & { id?: string };

/**
 * nestjs-pino configuration factory.
 *
 * - Pretty, colorized logs in development.
 * - Structured JSON logs in production/staging/testing (log-aggregator friendly).
 * - Request/response/error logging via pino-http (built into nestjs-pino).
 * - Correlation ID: reuses X-Request-Id if RequestIdMiddleware already set
 *   req.id (it runs first in the middleware chain); otherwise generates one
 *   here so logging never lacks a correlation ID even if ordering changes.
 * - Log level configurable via LOG_LEVEL.
 */
export function createPinoConfig(): Params {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const logLevel = process.env.LOG_LEVEL || 'info';
  const isDev = nodeEnv === 'development';

  return {
    pinoHttp: {
      level: logLevel,
      genReqId: (req: ReqWithId): string => {
        if (req.id) return req.id;
        const header = req.headers['x-request-id'];
        if (typeof header === 'string' && header.length > 0) return header;
        return randomUUID();
      },
      customProps: (req: ReqWithId) => ({
        requestId: req.id,
      }),
      transport: isDev
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              singleLine: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
      customLogLevel: (
        _req: IncomingMessage,
        res: ServerResponse,
        err?: Error,
      ): LevelWithSilent => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      customSuccessMessage: (
        req: IncomingMessage,
        res: ServerResponse,
      ): string => {
        return `${req.method ?? ''} ${req.url ?? ''} completed with ${res.statusCode}`;
      },
      customErrorMessage: (
        req: IncomingMessage,
        res: ServerResponse,
        err: Error,
      ): string => {
        return `${req.method ?? ''} ${req.url ?? ''} failed with ${res.statusCode}: ${err.message}`;
      },
      serializers: {
        req: (req: ReqWithId & { remoteAddress?: string }) => ({
          method: req.method,
          url: req.url,
          id: req.id,
          headers: {
            'user-agent': req.headers?.['user-agent'],
          },
          remoteAddress: req.remoteAddress,
        }),
        res: (res: ServerResponse) => ({
          statusCode: res.statusCode,
        }),
      },
    },
  };
}
