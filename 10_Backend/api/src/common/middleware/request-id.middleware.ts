import { Injectable, NestMiddleware, Logger } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";

declare module "express" {
  interface Request {
    id?: string;
  }
}

/**
 * Attaches a unique request ID to every incoming request.
 * - Reuses an incoming X-Request-Id header if present (useful behind a gateway).
 * - Otherwise generates a fresh UUID.
 * - Echoes it back as a response header and logs it for traceability.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger("RequestId");

  use(req: Request, res: Response, next: NextFunction) {
    const incoming = req.headers["x-request-id"];
    const requestId =
      typeof incoming === "string" && incoming.length > 0 ? incoming : uuidv4();

    req.id = requestId;
    res.setHeader("X-Request-Id", requestId);

    this.logger.log(`[${requestId}] ${req.method} ${req.originalUrl}`);
    next();
  }
}
