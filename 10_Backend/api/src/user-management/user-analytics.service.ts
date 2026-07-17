import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UserAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAnalytics(organizationId?: string) {
    const [
      activeUsers,
      inactiveUsers,
      onlineUsers,
      departmentCount,
      roleGroups,
    ] = await Promise.all([
      // A user with no profile row is considered active by default (matches UserProfile.isActive's default).
      this.prisma.user.count({
        where: { OR: [{ profile: { isActive: true } }, { profile: null }] },
      }),
      this.prisma.user.count({ where: { profile: { isActive: false } } }),
      this.prisma.userPresence.count({ where: { status: 'ONLINE' } }),
      organizationId
        ? this.prisma.department.count({ where: { organizationId } })
        : this.prisma.department.count(),
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    ]);

    const roleCount = Object.fromEntries(
      roleGroups.map((g) => [g.role, g._count._all]),
    );

    return {
      activeUsers,
      inactiveUsers,
      onlineUsers,
      departmentCount,
      roleCount,
    };
  }
}
