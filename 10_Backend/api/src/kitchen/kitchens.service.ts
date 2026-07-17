import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit/audit.service';
import { RequestMeta } from '../auth/utils/request-meta.util';
import { CreateKitchenDto, UpdateKitchenDto } from './dto/kitchen.dto';
import { UpdateKitchenPreferencesDto } from './dto/kitchen-preferences.dto';
import { SearchKitchensDto } from './dto/search-query.dto';

@Injectable()
export class KitchensService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    organizationId: string,
    dto: CreateKitchenDto,
    userId: string,
    meta: RequestMeta,
  ) {
    const household = await this.prisma.household.findFirst({
      where: { id: dto.householdId, organizationId, deletedAt: null },
    });
    if (!household) {
      throw new NotFoundException('Household not found in this organization');
    }

    const kitchen = await this.prisma.kitchen.create({
      data: {
        householdId: dto.householdId,
        organizationId,
        name: dto.name,
        type: dto.type ?? 'MAIN',
        location: dto.location,
        createdBy: userId,
        preferences: { create: {} },
      },
      include: { preferences: true },
    });

    await this.audit.log('KITCHEN_CREATED', userId, meta, {
      kitchenId: kitchen.id,
    });
    return kitchen;
  }

  async findAll(organizationId: string, dto: SearchKitchensDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.KitchenWhereInput = {
      organizationId,
      deletedAt: null,
      AND: [
        dto.query
          ? {
              OR: [
                { name: { contains: dto.query, mode: 'insensitive' } },
                { location: { contains: dto.query, mode: 'insensitive' } },
              ],
            }
          : {},
        dto.householdId ? { householdId: dto.householdId } : {},
        dto.status ? { status: dto.status as never } : {},
        dto.type ? { type: dto.type as never } : {},
      ],
    };

    const orderBy: Prisma.KitchenOrderByWithRelationInput =
      dto.sortBy === 'name'
        ? { name: dto.sortOrder ?? 'desc' }
        : { createdAt: dto.sortOrder ?? 'desc' };

    const [data, total] = await Promise.all([
      this.prisma.kitchen.findMany({ where, orderBy, skip, take: limit }),
      this.prisma.kitchen.count({ where }),
    ]);

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private async assertExists(organizationId: string, kitchenId: string) {
    const kitchen = await this.prisma.kitchen.findFirst({
      where: { id: kitchenId, organizationId, deletedAt: null },
    });
    if (!kitchen) {
      throw new NotFoundException('Kitchen not found');
    }
    return kitchen;
  }

  async findOne(organizationId: string, kitchenId: string) {
    return this.assertExists(organizationId, kitchenId);
  }

  async update(
    organizationId: string,
    kitchenId: string,
    dto: UpdateKitchenDto,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, kitchenId);

    const updated = await this.prisma.kitchen.update({
      where: { id: kitchenId },
      data: { ...dto, updatedBy: userId },
    });

    await this.audit.log('KITCHEN_UPDATED', userId, meta, { kitchenId });
    return updated;
  }

  async softDelete(
    organizationId: string,
    kitchenId: string,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, kitchenId);

    await this.prisma.kitchen.update({
      where: { id: kitchenId },
      data: { deletedAt: new Date(), updatedBy: userId },
    });

    await this.audit.log('KITCHEN_DELETED', userId, meta, { kitchenId });
    return { message: 'Kitchen deleted' };
  }

  async archive(
    organizationId: string,
    kitchenId: string,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, kitchenId);

    const updated = await this.prisma.kitchen.update({
      where: { id: kitchenId },
      data: { status: 'ARCHIVED', updatedBy: userId },
    });

    await this.audit.log('KITCHEN_ARCHIVED', userId, meta, { kitchenId });
    return updated;
  }

  async restore(
    organizationId: string,
    kitchenId: string,
    userId: string,
    meta: RequestMeta,
  ) {
    await this.assertExists(organizationId, kitchenId);

    const updated = await this.prisma.kitchen.update({
      where: { id: kitchenId },
      data: { status: 'ACTIVE', updatedBy: userId },
    });

    await this.audit.log('KITCHEN_RESTORED', userId, meta, { kitchenId });
    return updated;
  }

  async getPreferences(organizationId: string, kitchenId: string) {
    await this.assertExists(organizationId, kitchenId);

    const preferences = await this.prisma.kitchenPreferences.findUnique({
      where: { kitchenId },
    });
    if (preferences) return preferences;
    return this.prisma.kitchenPreferences.create({ data: { kitchenId } });
  }

  async updatePreferences(
    organizationId: string,
    kitchenId: string,
    dto: UpdateKitchenPreferencesDto,
  ) {
    await this.getPreferences(organizationId, kitchenId); // ensures a row exists
    return this.prisma.kitchenPreferences.update({
      where: { kitchenId },
      data: dto,
    });
  }

  async getAnalytics(organizationId: string) {
    const [total, active, archived, typeGroups] = await Promise.all([
      this.prisma.kitchen.count({ where: { organizationId, deletedAt: null } }),
      this.prisma.kitchen.count({
        where: { organizationId, deletedAt: null, status: 'ACTIVE' },
      }),
      this.prisma.kitchen.count({
        where: { organizationId, deletedAt: null, status: 'ARCHIVED' },
      }),
      this.prisma.kitchen.groupBy({
        by: ['type'],
        where: { organizationId, deletedAt: null },
        _count: { _all: true },
      }),
    ]);

    const byType = Object.fromEntries(
      typeGroups.map((g) => [g.type, g._count._all]),
    );

    return {
      totalKitchens: total,
      activeKitchens: active,
      archivedKitchens: archived,
      byType,
    };
  }
}
