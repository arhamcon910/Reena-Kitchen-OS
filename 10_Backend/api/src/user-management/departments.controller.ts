import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrgRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../organizations/guards/tenant.guard';
import { OrgRolesGuard } from '../organizations/guards/org-roles.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateEmploymentDto } from './dto/update-employment.dto';

/**
 * Nested under the same /organizations/:organizationId prefix used by
 * PKG-0006's OrganizationsController, reusing its TenantGuard/OrgRolesGuard
 * (imported, not modified). Routes here are new sub-resources
 * (departments, member employment) that don't overlap with any existing
 * OrganizationsController path.
 */
@ApiTags('Departments')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, TenantGuard)
@Controller('organizations/:organizationId')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post('departments')
  @ApiOperation({ summary: 'Create a department within this organization' })
  @ApiCreatedResponse({ description: 'Department created' })
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateDepartmentDto,
  ) {
    return this.departmentsService.create(organizationId, dto);
  }

  @Get('departments')
  @ApiOperation({ summary: 'List departments in this organization' })
  @ApiOkResponse({ description: 'List of departments' })
  list(@Param('organizationId') organizationId: string) {
    return this.departmentsService.list(organizationId);
  }

  @Get('members/:userId/employment')
  @ApiOperation({
    summary: "Get a member's employment record in this organization",
  })
  @ApiOkResponse({ description: 'Employment record' })
  getEmployment(
    @Param('organizationId') organizationId: string,
    @Param('userId') userId: string,
  ) {
    return this.departmentsService.getEmployment(userId, organizationId);
  }

  @UseGuards(OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch('members/:userId/employment')
  @ApiOperation({ summary: "Create or update a member's employment record" })
  @ApiOkResponse({ description: 'Employment record created/updated' })
  upsertEmployment(
    @Param('organizationId') organizationId: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateEmploymentDto,
  ) {
    return this.departmentsService.upsertEmployment(
      userId,
      organizationId,
      dto,
    );
  }
}
