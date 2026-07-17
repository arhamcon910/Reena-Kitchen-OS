import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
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
import { HouseholdsService } from './households.service';
import { CreateHouseholdDto, UpdateHouseholdDto } from './dto/household.dto';
import { UpdateHouseholdSettingsDto } from './dto/household-settings.dto';
import { SearchHouseholdsDto } from './dto/search-query.dto';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: string };
}

@ApiTags('Households')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller('organizations/:organizationId/households')
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {}

  // Static route declared before the dynamic :householdId routes below,
  // avoiding the same route-shape collision class discovered in PKG-0007
  // (here it is safe regardless since both routes are on this one
  // controller, but the ordering precaution is kept for clarity/consistency).
  @Get('analytics/overview')
  @ApiOperation({ summary: 'Household analytics for this organization' })
  @ApiOkResponse({ description: 'Household statistics' })
  analytics(@Param('organizationId') organizationId: string) {
    return this.householdsService.getAnalytics(organizationId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a household' })
  @ApiCreatedResponse({ description: 'Household created' })
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateHouseholdDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.householdsService.create(
      organizationId,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Search, filter, sort, and paginate households' })
  @ApiOkResponse({ description: 'Paginated list of households' })
  findAll(
    @Param('organizationId') organizationId: string,
    @Query() dto: SearchHouseholdsDto,
  ) {
    return this.householdsService.findAll(organizationId, dto);
  }

  @Get(':householdId')
  @ApiOperation({ summary: 'Get household details' })
  @ApiOkResponse({ description: 'Household details' })
  findOne(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
  ) {
    return this.householdsService.findOne(organizationId, householdId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':householdId')
  @ApiOperation({ summary: 'Update a household' })
  @ApiOkResponse({ description: 'Household updated' })
  update(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
    @Body() dto: UpdateHouseholdDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.householdsService.update(
      organizationId,
      householdId,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Delete(':householdId')
  @ApiOperation({ summary: 'Soft-delete a household' })
  @ApiOkResponse({ description: 'Household deleted' })
  remove(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.householdsService.softDelete(
      organizationId,
      householdId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post(':householdId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a household' })
  @ApiOkResponse({ description: 'Household archived' })
  archive(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.householdsService.archive(
      organizationId,
      householdId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post(':householdId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore an archived household' })
  @ApiOkResponse({ description: 'Household restored' })
  restore(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.householdsService.restore(
      organizationId,
      householdId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Get(':householdId/settings')
  @ApiOperation({ summary: 'Get household settings' })
  @ApiOkResponse({ description: 'Household settings' })
  getSettings(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
  ) {
    return this.householdsService.getSettings(organizationId, householdId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':householdId/settings')
  @ApiOperation({ summary: 'Update household settings' })
  @ApiOkResponse({ description: 'Settings updated' })
  updateSettings(
    @Param('organizationId') organizationId: string,
    @Param('householdId') householdId: string,
    @Body() dto: UpdateHouseholdSettingsDto,
  ) {
    return this.householdsService.updateSettings(
      organizationId,
      householdId,
      dto,
    );
  }
}
