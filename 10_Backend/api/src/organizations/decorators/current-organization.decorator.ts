import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/**
 * Retrieves the organization attached by TenantMiddleware/TenantGuard.
 * Use only on routes guarded by TenantGuard, where req.organization is
 * guaranteed to be set.
 */
export const CurrentOrganization = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<Request>();
    return req.organization;
  },
);
