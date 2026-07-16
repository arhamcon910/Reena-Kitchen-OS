import { Injectable, Logger } from '@nestjs/common';
import { AuditEventType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditContext {
  ip?: string;
  userAgent?: string;
}

/**
 * Records security-relevant auth events (PKG-0005 task 12).
 * Writes to the audit_events table and also logs via the app logger so
 * events show up in structured logs (PKG-0004) as well as being queryable.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  async log(
    type: AuditEventType,
    userId: string | null,
    context: AuditContext = {},
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    this.logger.log(`${type}${userId ? ` user=${userId}` : ''}`);

    await this.prisma.auditEvent.create({
      data: {
        type,
        userId: userId ?? undefined,
        ip: context.ip,
        userAgent: context.userAgent,
        metadata: metadata as never,
      },
    });
  }
}
