import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Request } from 'express';
import { OrganizationMember } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

declare module 'express' {
  interface Request {
    membership?: OrganizationMember;
  }
}

interface RequestUser {
  id: string;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Enforces tenant access. Must run after JwtAuthGuard (needs req.user).
 *
 * Resolves the organization from, in order: a route param named
 * `organizationId` (guards run after Nest's routing/param-binding, unlike
 * global middleware, so req.params is reliably populated here), or
 * req.organization already set by TenantMiddleware from an
 * X-Organization-Id header.
 *
 * Then validates:
 *   - The organization exists and is not soft-deleted (404 otherwise).
 *   - The authenticated user is a member of it (403 otherwise).
 *   - The organization is ACTIVE (403 if suspended/archived).
 * Attaches req.organization and req.membership for downstream handlers.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: RequestUser }>();

    const organizationId =
      firstValue(req.params?.organizationId) || req.organizationId;
    if (!organizationId) {
      throw new BadRequestException('Organization context required');
    }

    const organization =
      req.organization?.id === organizationId
        ? req.organization
        : await this.prisma.organization.findFirst({
            where: { id: organizationId, deletedAt: null },
          });

    if (!organization) {
      throw new BadRequestException('Organization not found');
    }
    if (!req.user) {
      throw new ForbiddenException('Authentication required');
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: organization.id,
          userId: req.user.id,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    if (organization.status !== 'ACTIVE') {
      throw new ForbiddenException(
        `Organization is ${organization.status.toLowerCase()}`,
      );
    }

    req.organization = organization;
    req.membership = membership;
    return true;
  }
}
