import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { OrgRole } from '@prisma/client';
import { ORG_ROLES_KEY } from '../decorators/org-roles.decorator';

/**
 * Must run after TenantGuard (needs req.membership). If no @OrgRoles()
 * metadata is present, access is allowed � this guard only restricts
 * routes that explicitly opt in.
 */
@Injectable()
export class OrgRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<OrgRole[]>(
      ORG_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest<Request>();
    const memberRole = req.membership?.role;

    if (!memberRole || !requiredRoles.includes(memberRole)) {
      throw new ForbiddenException(
        `This action requires one of the following organization roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
