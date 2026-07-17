import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit/audit.service';
import { RequestMeta } from '../auth/utils/request-meta.util';
import {
  AddHouseholdMemberDto,
  UpdateHouseholdMemberDto,
} from './dto/household-member.dto';
import { UpdateFamilyMemberProfileDto } from './dto/family-member-profile.dto';

@Injectable()
export class HouseholdMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(householdId: string) {
    return this.prisma.householdMember.findMany({
      where: { householdId },
      orderBy: { joinedAt: 'asc' },
      include: {
        user: { select: { id: true, email: true, name: true } },
        profile: true,
      },
    });
  }

  private async findMemberOrThrow(householdId: string, memberId: string) {
    const member = await this.prisma.householdMember.findUnique({
      where: { id: memberId },
    });
    if (!member || member.householdId !== householdId) {
      throw new NotFoundException('Household member not found');
    }
    return member;
  }

  async addMember(
    householdId: string,
    dto: AddHouseholdMemberDto,
    invitedBy: string,
    meta: RequestMeta,
  ) {
    try {
      const member = await this.prisma.householdMember.create({
        data: {
          householdId,
          userId: dto.userId,
          role: dto.role ?? 'ADULT',
          invitedBy,
        },
        include: { user: { select: { id: true, email: true, name: true } } },
      });

      await this.audit.log('HOUSEHOLD_MEMBER_ADDED', invitedBy, meta, {
        householdId,
        addedUserId: dto.userId,
      });

      return member;
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'This user is already a member of this household',
        );
      }
      throw err;
    }
  }

  async updateRole(
    householdId: string,
    memberId: string,
    dto: UpdateHouseholdMemberDto,
  ) {
    await this.findMemberOrThrow(householdId, memberId);
    return this.prisma.householdMember.update({
      where: { id: memberId },
      data: { role: dto.role },
    });
  }

  async removeMember(
    householdId: string,
    memberId: string,
    actingUserId: string,
    meta: RequestMeta,
  ) {
    const member = await this.findMemberOrThrow(householdId, memberId);

    await this.prisma.householdMember.delete({ where: { id: memberId } });

    await this.audit.log('HOUSEHOLD_MEMBER_REMOVED', actingUserId, meta, {
      householdId,
      removedUserId: member.userId,
    });

    return { message: 'Household member removed' };
  }

  async getProfile(householdId: string, memberId: string) {
    await this.findMemberOrThrow(householdId, memberId);

    const profile = await this.prisma.familyMemberProfile.findUnique({
      where: { householdMemberId: memberId },
    });
    if (profile) return profile;
    return this.prisma.familyMemberProfile.create({
      data: { householdMemberId: memberId },
    });
  }

  async updateProfile(
    householdId: string,
    memberId: string,
    dto: UpdateFamilyMemberProfileDto,
  ) {
    await this.getProfile(householdId, memberId); // ensures a row exists

    return this.prisma.familyMemberProfile.update({
      where: { householdMemberId: memberId },
      data: dto,
    });
  }
}
