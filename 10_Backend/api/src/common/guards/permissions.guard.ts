import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';

interface RequestUser {
  permissions?: string[];
}

/**
 * RBAC foundation (PKG-0005) � framework scaffold only.
 *
 * No business permission set is defined yet, so `req.user.permissions`
 * will typically be empty/undefined until a future package assigns real
 * permissions to roles/users. Until then, any route using @Permissions()
 * will deny access unless the token payload explicitly carries matching
 * permission strings � this is intentional: the guard is wired and ready,
 * but nothing should silently "pass" a permission check that doesn't
 * actually exist yet.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const userPermissions = request.user?.permissions ?? [];

    return required.every((perm) => userPermissions.includes(perm));
  }
}
