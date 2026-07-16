import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { Organization } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

declare module "express" {
  interface Request {
    organizationId?: string;
    organization?: Organization;
  }
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Resolves organization context from an `X-Organization-Id` header, for
 * routes outside this module that want tenant context without a route
 * param (e.g. pantry/recipe endpoints in later packages).
 *
 * NOTE: this middleware is registered globally (forRoutes('*')), which in
 * Express runs *before* routing/param-binding occurs — so req.params is
 * never populated at this point, only headers are available. Route-param
 * based resolution (e.g. /organizations/:organizationId) is therefore done
 * in TenantGuard instead, since guards execute after routing.
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly prisma: PrismaService) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    const organizationId = firstValue(req.headers["x-organization-id"]);

    if (organizationId) {
      req.organizationId = organizationId;
      const organization = await this.prisma.organization.findFirst({
        where: { id: organizationId, deletedAt: null },
      });
      if (organization) {
        req.organization = organization;
      }
    }

    next();
  }
}
