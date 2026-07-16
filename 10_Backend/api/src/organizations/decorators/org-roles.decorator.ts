import { SetMetadata } from '@nestjs/common';
import { OrgRole } from '@prisma/client';

export const ORG_ROLES_KEY = 'orgRoles';

/**
 * PKG-0006 RBAC integration: mirrors PKG-0005's @Roles()/RolesGuard pattern,
 * but checks organization-membership role (req.membership.role, attached by
 * TenantGuard) instead of the platform-level Role. Use alongside
 * JwtAuthGuard + TenantGuard: @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
 */
export const OrgRoles = (...roles: OrgRole[]) =>
  SetMetadata(ORG_ROLES_KEY, roles);
