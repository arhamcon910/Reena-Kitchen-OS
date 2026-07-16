import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Organization, OrgRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit/audit.service';
import { RequestMeta } from '../auth/utils/request-meta.util';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { UpdateOrganizationSettingsDto } from './dto/update-organization-settings.dto';

interface CurrentUser {
  id: string;
  email: string;
  role: string;
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateOrganizationDto, userId: string, meta: RequestMeta) {
    try {
      const organization = await this.prisma.organization.create({
        data: {
          name: dto.name,
          code: dto.code,
          logo: dto.logo,
          timezone: dto.timezone ?? 'UTC',
          currency: dto.currency ?? 'USD',
          language: dto.language ?? 'en',
          createdBy: userId,
          settings: { create: {} },
          members: {
            create: { userId, role: OrgRole.OWNER },
          },
        },
        include: { settings: true },
      });

      await this.audit.log('ORGANIZATION_CREATED', userId, meta, {
        organizationId: organization.id,
      });

      return organization;
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException('Organization code already in use');
      }
      throw err;
    }
  }

  async findAllForUser(userId: string) {
    return this.prisma.organization.findMany({
      where: { deletedAt: null, members: { some: { userId } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(
    organization: Organization,
    dto: UpdateOrganizationDto,
    userId: string,
    meta: RequestMeta,
  ) {
    const updated = await this.prisma.organization.update({
      where: { id: organization.id },
      data: { ...dto, updatedBy: userId },
    });

    await this.audit.log('ORGANIZATION_UPDATED', userId, meta, {
      organizationId: organization.id,
    });

    return updated;
  }

  async softDelete(
    organization: Organization,
    userId: string,
    meta: RequestMeta,
  ) {
    const deleted = await this.prisma.organization.update({
      where: { id: organization.id },
      data: { deletedAt: new Date(), status: 'ARCHIVED', updatedBy: userId },
    });

    await this.audit.log('ORGANIZATION_DELETED', userId, meta, {
      organizationId: organization.id,
    });

    return { message: 'Organization deleted', organization: deleted };
  }

  async getSettings(organizationId: string) {
    const settings = await this.prisma.organizationSettings.findUnique({
      where: { organizationId },
    });
    if (!settings) {
      // Defensive fallback for organizations created before settings existed.
      return this.prisma.organizationSettings.create({
        data: { organizationId },
      });
    }
    return settings;
  }

  async updateSettings(
    organizationId: string,
    dto: UpdateOrganizationSettingsDto,
  ) {
    await this.getSettings(organizationId); // ensures a row exists
    return this.prisma.organizationSettings.update({
      where: { organizationId },
      data: dto as Prisma.OrganizationSettingsUpdateInput,
    });
  }

  async listMembers(organizationId: string) {
    return this.prisma.organizationMember.findMany({
      where: { organizationId },
      orderBy: { joinedAt: 'asc' },
      include: {
        user: { select: { id: true, email: true, name: true } },
      },
    });
  }

  async removeMember(
    organization: Organization,
    memberId: string,
    actingUserId: string,
    meta: RequestMeta,
  ) {
    const member = await this.prisma.organizationMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.organizationId !== organization.id) {
      throw new NotFoundException('Member not found in this organization');
    }
    if (member.role === OrgRole.OWNER) {
      throw new ForbiddenException(
        'Cannot remove the organization owner. Transfer ownership or delete the organization instead.',
      );
    }

    await this.prisma.organizationMember.delete({ where: { id: memberId } });

    await this.audit.log('MEMBER_REMOVED', actingUserId, meta, {
      organizationId: organization.id,
      removedUserId: member.userId,
    });

    return { message: 'Member removed' };
  }

  /**
   * Issues a new access token carrying organization context, as requested.
   * Note: JwtStrategy (PKG-0005, not modified here) only reads {sub, email,
   * role} from a token, so this extra `organizationId` claim is not what
   * drives per-request authorization � TenantMiddleware/TenantGuard do that,
   * via a route param or the X-Organization-Id header. This token still
   * gives clients a fresh, valid access token reflecting the switch, and any
   * consumer that wants to read the org claim directly may decode it.
   */
  async switchOrganization(
    user: CurrentUser,
    organizationId: string,
    meta: RequestMeta,
  ) {
    const organization = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.status !== 'ACTIVE') {
      throw new ForbiddenException(
        `Organization is ${organization.status.toLowerCase()}`,
      );
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.id } },
    });
    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    const accessToken = this.jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        organizationId,
        orgRole: membership.role,
      },
      {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.configService.get<string>('JWT_EXPIRES', '15m'),
      } as any,
    );

    await this.audit.log('ORGANIZATION_SWITCHED', user.id, meta, {
      organizationId,
    });

    return { accessToken, organizationId, role: membership.role };
  }
}
