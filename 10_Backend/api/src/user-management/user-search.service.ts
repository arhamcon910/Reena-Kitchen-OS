import { Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SearchUsersDto } from './dto/search-users.dto';

@Injectable()
export class UserSearchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Searches/filters/sorts/paginates users. `department` filtering requires
   * an organizationId (users are scoped to departments per-organization via
   * UserEmployment) � if department is requested without an organizationId,
   * it is ignored rather than erroring, since department alone is ambiguous
   * across organizations.
   */
  async search(dto: SearchUsersDto, organizationId?: string) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      AND: [
        dto.query
          ? {
              OR: [
                { email: { contains: dto.query, mode: 'insensitive' } },
                { name: { contains: dto.query, mode: 'insensitive' } },
              ],
            }
          : {},
        dto.role ? { role: dto.role as Role } : {},
        dto.status
          ? { profile: { isActive: dto.status.toLowerCase() === 'active' } }
          : {},
        dto.department && organizationId
          ? {
              employments: {
                some: { organizationId, departmentId: dto.department },
              },
            }
          : {},
      ],
    };

    const orderBy: Prisma.UserOrderByWithRelationInput =
      dto.sortBy === 'name'
        ? { name: dto.sortOrder ?? 'desc' }
        : { createdAt: dto.sortOrder ?? 'desc' };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          profile: {
            select: { displayName: true, avatarUrl: true, isActive: true },
          },
          presence: { select: { status: true, lastSeenAt: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
