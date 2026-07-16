import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

/**
 * RBAC foundation (PKG-0005) � framework only. No business permission set
 * exists yet; this decorator and its guard are scaffolding for future
 * packages to attach real permission strings to. Use:
 * @Permissions("recipes:write")
 */
export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
