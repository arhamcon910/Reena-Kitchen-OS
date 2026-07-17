import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function csvEscape(
  value: string | number | boolean | null | undefined,
): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

@Injectable()
export class BulkOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Activate/deactivate: ensures a UserProfile row exists for every target
   * user first (profiles are otherwise lazily created), then sets isActive. */
  async setActiveStatus(userIds: string[], isActive: boolean) {
    const existing = await this.prisma.userProfile.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true },
    });
    const existingIds = new Set(existing.map((p) => p.userId));
    const missing = userIds.filter((id) => !existingIds.has(id));

    if (missing.length > 0) {
      await this.prisma.userProfile.createMany({
        data: missing.map((userId) => ({ userId, isActive })),
        skipDuplicates: true,
      });
    }

    const result = await this.prisma.userProfile.updateMany({
      where: { userId: { in: userIds } },
      data: { isActive },
    });

    return { updated: result.count };
  }

  async assignRole(userIds: string[], role: Role) {
    const result = await this.prisma.user.updateMany({
      where: { id: { in: userIds } },
      data: { role },
    });
    return { updated: result.count };
  }

  async assignDepartment(
    userIds: string[],
    organizationId: string,
    departmentId: string,
  ) {
    await Promise.all(
      userIds.map((userId) =>
        this.prisma.userEmployment.upsert({
          where: { userId_organizationId: { userId, organizationId } },
          create: { userId, organizationId, departmentId },
          update: { departmentId },
        }),
      ),
    );
    return { updated: userIds.length };
  }

  /** Returns CSV text. Controller is responsible for setting response headers. */
  async exportUsers(userIds?: string[]): Promise<string> {
    const users = await this.prisma.user.findMany({
      where: userIds ? { id: { in: userIds } } : undefined,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        profile: { select: { isActive: true, displayName: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const header = [
      'id',
      'email',
      'name',
      'role',
      'isActive',
      'displayName',
      'createdAt',
    ];
    const rows = users.map((u) =>
      [
        u.id,
        u.email,
        u.name,
        u.role,
        u.profile?.isActive ?? true,
        u.profile?.displayName,
        u.createdAt.toISOString(),
      ]
        .map(csvEscape)
        .join(','),
    );

    return [header.join(','), ...rows].join('\n');
  }
}
