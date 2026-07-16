import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

declare module 'express' {
  interface Request {
    id?: string;
  }
}

/**
 * Attaches a unique request ID to every incoming request.
 *
 * Resolution order (first match wins), so this stays consistent regardless
 * of middleware execution order relative to nestjs-pino (which also assigns
 * req.id via its own genReqId):
 *   1. req.id, if something upstream (e.g. pino-http) already set one.
 *   2. An incoming X-Request-Id header (useful behind a gateway).
 *   3. A freshly generated UUID.
 *
 * Echoes the final ID back as a response header and logs it for traceability.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('RequestId');

  use(req: Request, res: Response, next: NextFunction) {
    const incoming = req.headers['x-request-id'];
    const requestId =
      req.id ||
      (typeof incoming === 'string' && incoming.length > 0
        ? incoming
        : uuidv4());

    req.id = requestId;
    res.setHeader('X-Request-Id', requestId);

    this.logger.log(`[${requestId}] ${req.method} ${req.originalUrl}`);
    next();
  }
}
