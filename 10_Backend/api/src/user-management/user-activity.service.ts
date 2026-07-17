import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Reads the activity timeline for a user by querying the existing
 * AuditEvent table (PKG-0005) rather than maintaining a separate,
 * duplicate activity log. Covers the requested event set (login, logout,
 * password changed, profile updated, invitation accepted, organization
 * switched) plus any other audited event for that user.
 */
@Injectable()
export class UserActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async getTimeline(userId: string, limit = 50) {
    return this.prisma.auditEvent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        type: true,
        ip: true,
        userAgent: true,
        metadata: true,
        createdAt: true,
      },
    });
  }
}
