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
import { KitchensService } from './kitchens.service';
import { CreateKitchenDto, UpdateKitchenDto } from './dto/kitchen.dto';
import { UpdateKitchenPreferencesDto } from './dto/kitchen-preferences.dto';
import { SearchKitchensDto } from './dto/search-query.dto';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: string };
}

@ApiTags('Kitchens')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller('organizations/:organizationId/kitchens')
export class KitchensController {
  constructor(private readonly kitchensService: KitchensService) {}

  // Static route declared before the dynamic :kitchenId routes below.
  @Get('analytics/overview')
  @ApiOperation({ summary: 'Kitchen analytics for this organization' })
  @ApiOkResponse({ description: 'Kitchen statistics' })
  analytics(@Param('organizationId') organizationId: string) {
    return this.kitchensService.getAnalytics(organizationId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a kitchen within a household' })
  @ApiCreatedResponse({ description: 'Kitchen created' })
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateKitchenDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.kitchensService.create(
      organizationId,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Get()
  @ApiOperation({
    summary:
      'Search, filter, sort, and paginate kitchens (optionally by household)',
  })
  @ApiOkResponse({ description: 'Paginated list of kitchens' })
  findAll(
    @Param('organizationId') organizationId: string,
    @Query() dto: SearchKitchensDto,
  ) {
    return this.kitchensService.findAll(organizationId, dto);
  }

  @Get(':kitchenId')
  @ApiOperation({ summary: 'Get kitchen details' })
  @ApiOkResponse({ description: 'Kitchen details' })
  findOne(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
  ) {
    return this.kitchensService.findOne(organizationId, kitchenId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':kitchenId')
  @ApiOperation({ summary: 'Update a kitchen' })
  @ApiOkResponse({ description: 'Kitchen updated' })
  update(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
    @Body() dto: UpdateKitchenDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.kitchensService.update(
      organizationId,
      kitchenId,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Delete(':kitchenId')
  @ApiOperation({ summary: 'Soft-delete a kitchen' })
  @ApiOkResponse({ description: 'Kitchen deleted' })
  remove(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.kitchensService.softDelete(
      organizationId,
      kitchenId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post(':kitchenId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a kitchen' })
  @ApiOkResponse({ description: 'Kitchen archived' })
  archive(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.kitchensService.archive(
      organizationId,
      kitchenId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post(':kitchenId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore an archived kitchen' })
  @ApiOkResponse({ description: 'Kitchen restored' })
  restore(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.kitchensService.restore(
      organizationId,
      kitchenId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Get(':kitchenId/preferences')
  @ApiOperation({ summary: 'Get kitchen preferences' })
  @ApiOkResponse({ description: 'Kitchen preferences' })
  getPreferences(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
  ) {
    return this.kitchensService.getPreferences(organizationId, kitchenId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':kitchenId/preferences')
  @ApiOperation({ summary: 'Update kitchen preferences' })
  @ApiOkResponse({ description: 'Preferences updated' })
  updatePreferences(
    @Param('organizationId') organizationId: string,
    @Param('kitchenId') kitchenId: string,
    @Body() dto: UpdateKitchenPreferencesDto,
  ) {
    return this.kitchensService.updatePreferences(
      organizationId,
      kitchenId,
      dto,
    );
  }
}
