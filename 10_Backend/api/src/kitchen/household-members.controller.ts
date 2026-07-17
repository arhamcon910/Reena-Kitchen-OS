import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { OrgRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { extractRequestMeta } from '../auth/utils/request-meta.util';
import { TenantGuard } from '../organizations/guards/tenant.guard';
import { OrgRolesGuard } from '../organizations/guards/org-roles.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { HouseholdMembersService } from './household-members.service';
import {
  AddHouseholdMemberDto,
  UpdateHouseholdMemberDto,
} from './dto/household-member.dto';
import { UpdateFamilyMemberProfileDto } from './dto/family-member-profile.dto';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: string };
}

@ApiTags('Household Members')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller('organizations/:organizationId/households/:householdId/members')
export class HouseholdMembersController {
  constructor(private readonly membersService: HouseholdMembersService) {}

  @Get()
  @ApiOperation({ summary: 'List household members' })
  @ApiOkResponse({ description: 'List of household members' })
  list(@Param('householdId') householdId: string) {
    return this.membersService.list(householdId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Add a household member' })
  @ApiCreatedResponse({ description: 'Member added' })
  addMember(
    @Param('householdId') householdId: string,
    @Body() dto: AddHouseholdMemberDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.membersService.addMember(
      householdId,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':memberId')
  @ApiOperation({ summary: "Update a household member's role" })
  @ApiOkResponse({ description: 'Role updated' })
  updateRole(
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateHouseholdMemberDto,
  ) {
    return this.membersService.updateRole(householdId, memberId, dto);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Delete(':memberId')
  @ApiOperation({ summary: 'Remove a household member' })
  @ApiOkResponse({ description: 'Member removed' })
  removeMember(
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.membersService.removeMember(
      householdId,
      memberId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Get(':memberId/profile')
  @ApiOperation({ summary: "Get a household member's family profile" })
  @ApiOkResponse({ description: 'Family member profile' })
  getProfile(
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.membersService.getProfile(householdId, memberId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':memberId/profile')
  @ApiOperation({ summary: "Update a household member's family profile" })
  @ApiOkResponse({ description: 'Profile updated' })
  updateProfile(
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateFamilyMemberProfileDto,
  ) {
    return this.membersService.updateProfile(householdId, memberId, dto);
  }
}
