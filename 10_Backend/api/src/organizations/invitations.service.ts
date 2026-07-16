import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { randomBytes, createHash } from 'crypto';
import { Organization } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit/audit.service';
import { RequestMeta } from '../auth/utils/request-meta.util';
import { InviteMemberDto } from './dto/invite-member.dto';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days � not specified in spec, chosen as a reasonable default

interface CurrentUser {
  id: string;
  email: string;
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * NOTE: like TokensService (PKG-0005), there is no email-sending
 * integration in this repo. Raw invitation tokens are logged, not emailed.
 */
@Injectable()
export class InvitationsService {
  private readonly logger = new Logger('Invitations');

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async invite(
    organization: Organization,
    dto: InviteMemberDto,
    invitedByUserId: string,
    meta: RequestMeta,
  ) {
    const raw = randomBytes(32).toString('hex');
    const invitation = await this.prisma.organizationInvitation.create({
      data: {
        organizationId: organization.id,
        email: dto.email.toLowerCase(),
        role: dto.role ?? 'MEMBER',
        tokenHash: hashToken(raw),
        invitedBy: invitedByUserId,
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      },
    });

    this.logger.warn(
      `Invitation token for ${dto.email} to org ${organization.id} (no mail provider configured � logging instead): ${raw}`,
    );

    await this.audit.log('INVITATION_SENT', invitedByUserId, meta, {
      organizationId: organization.id,
      invitationId: invitation.id,
      email: invitation.email,
    });

    return { message: 'Invitation sent', invitationId: invitation.id };
  }

  async resend(
    organization: Organization,
    invitationId: string,
    invitedByUserId: string,
    meta: RequestMeta,
  ) {
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { id: invitationId },
    });

    if (!invitation || invitation.organizationId !== organization.id) {
      throw new NotFoundException('Invitation not found');
    }
    if (invitation.status !== 'PENDING') {
      throw new BadRequestException(
        `Invitation is already ${invitation.status.toLowerCase()}`,
      );
    }

    const raw = randomBytes(32).toString('hex');
    await this.prisma.organizationInvitation.update({
      where: { id: invitation.id },
      data: {
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      },
    });

    this.logger.warn(
      `Resent invitation token for ${invitation.email} to org ${organization.id} (no mail provider configured � logging instead): ${raw}`,
    );

    await this.audit.log('INVITATION_SENT', invitedByUserId, meta, {
      organizationId: organization.id,
      invitationId: invitation.id,
      email: invitation.email,
      resent: true,
    });

    return { message: 'Invitation resent' };
  }

  async accept(token: string, user: CurrentUser, meta: RequestMeta) {
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!invitation) {
      throw new BadRequestException('Invalid invitation token');
    }
    if (invitation.expiresAt < new Date()) {
      if (invitation.status === 'PENDING') {
        await this.prisma.organizationInvitation.update({
          where: { id: invitation.id },
          data: { status: 'EXPIRED' },
        });
      }
      throw new BadRequestException('Invitation has expired');
    }
    if (invitation.status !== 'PENDING') {
      throw new BadRequestException(
        `Invitation is already ${invitation.status.toLowerCase()}`,
      );
    }
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was not sent to your email address',
      );
    }

    const existingMembership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: invitation.organizationId,
          userId: user.id,
        },
      },
    });
    if (existingMembership) {
      await this.prisma.organizationInvitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      });
      throw new ConflictException(
        'You are already a member of this organization',
      );
    }

    await this.prisma.$transaction([
      this.prisma.organizationMember.create({
        data: {
          organizationId: invitation.organizationId,
          userId: user.id,
          role: invitation.role,
          invitedBy: invitation.invitedBy,
        },
      }),
      this.prisma.organizationInvitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      }),
    ]);

    await this.audit.log('INVITATION_ACCEPTED', user.id, meta, {
      organizationId: invitation.organizationId,
      invitationId: invitation.id,
    });

    return {
      message: 'Invitation accepted',
      organizationId: invitation.organizationId,
    };
  }

  async reject(token: string, user: CurrentUser, meta: RequestMeta) {
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!invitation) {
      throw new BadRequestException('Invalid invitation token');
    }
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was not sent to your email address',
      );
    }
    if (invitation.status !== 'PENDING') {
      throw new BadRequestException(
        `Invitation is already ${invitation.status.toLowerCase()}`,
      );
    }

    await this.prisma.organizationInvitation.update({
      where: { id: invitation.id },
      data: { status: 'REJECTED', respondedAt: new Date() },
    });

    await this.audit.log('INVITATION_REJECTED', user.id, meta, {
      organizationId: invitation.organizationId,
      invitationId: invitation.id,
    });

    return { message: 'Invitation rejected' };
  }

  async listForOrganization(organizationId: string) {
    return this.prisma.organizationInvitation.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
