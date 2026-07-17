import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit/audit.service';
import { RequestMeta } from '../auth/utils/request-meta.util';
import { CreateHouseholdDto, UpdateHouseholdDto } from './dto/household.dto';
import { UpdateHouseholdSettingsDto } from './dto/household-settings.dto';
import { SearchHouseholdsDto } from './dto/search-query.dto';

@Injectable()
export class HouseholdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * PKG-0008 FINAL PATCH: creates Household, HouseholdMember (the creator,
   * as HEAD / isPrimary / active), HouseholdSettings, and the audit event
   * all inside a single Prisma transaction, so a failure at any step rolls
   * back everything else.
   *
   * The audit event is written directly via the transaction client (`tx`)
   * rather than through AuditService.log() -- AuditService holds its own
   * separate PrismaService reference, so a call through it would not
   * actually participate in this transaction and would not be rolled back
   * together with the rest. AuditService itself is left unmodified; this
   * is a local, one-off replication of its exact write shape.
   */
  async create(
    organizationId: string,
    dto: CreateHouseholdDto,
    userId: string,
    meta: RequestMeta,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const household = await tx.household.create({
        data: {
          organizationId,
          name: dto.name,
          description: dto.description,
          timezone: dto.timezone,
          createdBy: userId,
        },
      });

      await tx.householdMember.create({
        data: {
          householdId: household.id,
          userId,
          role: 'HEAD',
          isPrimary: true,
          active: true,
        },
      });

      const settings = await tx.householdSettings.create({
        data: { householdId: household.id },
      });

      await tx.auditEvent.create({
        data: {
          type: 'HOUSEHOLD_CREATED',
          userId,
          ip: meta.ip,
          userAgent: meta.userAgent,
          metadata: { householdId: household.id } as never,
        },
      });

      return { ...household, settings };
    });
  }

  async findAll(organizationId: string, dto: SearchHouseholdsDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.HouseholdWhereInput = {
      organizationId,
      deletedAt: null,
      AND: [
        dto.query
          ? {
              OR: [
                { name: { contains: dto.query, mode: 'insensitive' } },
                { description: { contains: dto.query, mode: 'insensitive' } },
              ],
            }
          : {},
        dto.status ? { status: dto.status as never } : {},
      ],
    };

    const orderBy: Prisma.HouseholdOrderByWithRelationInput =
      dto.sortBy === 'name'
        ? { name: dto.sortOrder ?? 'desc' }
        : { createdAt: dto.sortOrder ?? 'desc' };

    const [data, total] = await Promise.all([
      this.prisma.household.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: { _count: { select: { members: true, kitchens: true } } },
      }),
      this.prisma.household.count({ where }),
    ]);

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(organizationId: string, householdId: string) {
    const household = await this.prisma.household.findFirst({
      where: { id: householdId, organizationId, deletedAt: null },
      include: { _count: { select: { members: true, kitchens: true } } },
    });
    if (!household) {
      throw new NotFoundException('Household not found');
    }
    return household;
  }

  private async assertExists(organizationId: string, householdId: string) {
    const household = await this.prisma.household.findFirst({
      where: { id: householdId, organizationId, deletedAt: null },
    });
    if (!household) {
      throw new NotFoundException('Household not found');
    }
    return household;
  }

  async update(
    organizationId: string,
    householdId: string,
    dto: UpdateHouseholdDto,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, householdId);

    const updated = await this.prisma.household.update({
      where: { id: householdId },
      data: { ...dto, updatedBy: userId },
    });

    await this.audit.log('HOUSEHOLD_UPDATED', userId, meta, { householdId });
    return updated;
  }

  async softDelete(
    organizationId: string,
    householdId: string,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, householdId);

    await this.prisma.household.update({
      where: { id: householdId },
      data: { deletedAt: new Date(), updatedBy: userId },
    });

    await this.audit.log('HOUSEHOLD_DELETED', userId, meta, { householdId });
    return { message: 'Household deleted' };
  }

  async archive(
    organizationId: string,
    householdId: string,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, householdId);

    const updated = await this.prisma.household.update({
      where: { id: householdId },
      data: { status: 'ARCHIVED', updatedBy: userId },
    });

    await this.audit.log('HOUSEHOLD_ARCHIVED', userId, meta, { householdId });
    return updated;
  }

  async restore(
    organizationId: string,
    householdId: string,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, householdId);

    const updated = await this.prisma.household.update({
      where: { id: householdId },
      data: { status: 'ACTIVE', updatedBy: userId },
    });

    await this.audit.log('HOUSEHOLD_RESTORED', userId, meta, { householdId });
    return updated;
  }

  async getSettings(organizationId: string, householdId: string) {
    await this.assertExists(organizationId, householdId);

    const settings = await this.prisma.householdSettings.findUnique({
      where: { householdId },
    });
    if (settings) return settings;
    return this.prisma.householdSettings.create({ data: { householdId } });
  }

  async updateSettings(
    organizationId: string,
    householdId: string,
    dto: UpdateHouseholdSettingsDto,
  ) {
    await this.getSettings(organizationId, householdId); // ensures a row exists
    return this.prisma.householdSettings.update({
      where: { householdId },
      data: dto as Prisma.HouseholdSettingsUpdateInput,
    });
  }

  async getAnalytics(organizationId: string) {
    const [total, active, archived, kitchenCount, memberCount] =
      await Promise.all([
        this.prisma.household.count({
          where: { organizationId, deletedAt: null },
        }),
        this.prisma.household.count({
          where: { organizationId, deletedAt: null, status: 'ACTIVE' },
        }),
        this.prisma.household.count({
          where: { organizationId, deletedAt: null, status: 'ARCHIVED' },
        }),
        this.prisma.kitchen.count({
          where: { organizationId, deletedAt: null },
        }),
        this.prisma.householdMember.count({
          where: { household: { organizationId, deletedAt: null } },
        }),
      ]);

    return {
      totalHouseholds: total,
      activeHouseholds: active,
      archivedHouseholds: archived,
      totalKitchens: kitchenCount,
      totalMembers: memberCount,
      averageMembersPerHousehold:
        total > 0 ? Number((memberCount / total).toFixed(2)) : 0,
    };
  }
}
