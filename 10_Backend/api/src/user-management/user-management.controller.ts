import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { OrgRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { extractRequestMeta } from '../auth/utils/request-meta.util';
import { TenantGuard } from '../organizations/guards/tenant.guard';
import { OrgRolesGuard } from '../organizations/guards/org-roles.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { UserProfileService } from './user-profile.service';
import { UserSearchService } from './user-search.service';
import { BulkOperationsService } from './bulk-operations.service';
import { UserAnalyticsService } from './user-analytics.service';
import { UserActivityService } from './user-activity.service';
import { avatarUploadOptions } from './utils/avatar-upload.config';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdatePresenceDto } from './dto/update-presence.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import {
  BulkUserIdsDto,
  BulkAssignRoleDto,
  BulkAssignDepartmentDto,
} from './dto/bulk-operations.dto';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: string };
}

@ApiTags('User Management')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UserManagementController {
  constructor(
    private readonly profileService: UserProfileService,
    private readonly searchService: UserSearchService,
    private readonly bulkService: BulkOperationsService,
    private readonly analyticsService: UserAnalyticsService,
    private readonly activityService: UserActivityService,
  ) {}

  // -- Directory / analytics / bulk endpoints -------------------------------
  // PKG-0007 FINAL SECURITY PATCH: restricted to Organization OWNER/ADMIN,
  // reusing PKG-0006's TenantGuard + OrgRolesGuard + @OrgRoles() unchanged.
  // Organization context is resolved from the X-Organization-Id header via
  // the globally-applied TenantMiddleware (no route param needed here).
  //
  // Bare GET /users (not /users/search): deliberately avoids the same
  // 2-path-segment shape as the pre-existing UsersController's
  // GET /users/:id, which caused a confirmed route collision earlier.
  // /users/analytics/overview (not /users/analytics) avoids the same issue.

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Get()
  @ApiOperation({
    summary:
      'Search, filter, sort, and paginate users (Organization OWNER/ADMIN only)',
  })
  @ApiOkResponse({ description: 'Paginated list of matching users' })
  search(
    @Query() dto: SearchUsersDto,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.searchService.search(dto, organizationId);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Get('analytics/overview')
  @ApiOperation({
    summary:
      'User analytics (Organization OWNER/ADMIN only): active/inactive/online counts, department/role counts',
  })
  @ApiOkResponse({ description: 'Analytics summary' })
  analytics(@Query('organizationId') organizationId?: string) {
    return this.analyticsService.getAnalytics(organizationId);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post('bulk/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Bulk activate users (Organization OWNER/ADMIN only)',
  })
  @ApiOkResponse({ description: 'Number of users updated' })
  bulkActivate(@Body() dto: BulkUserIdsDto) {
    return this.bulkService.setActiveStatus(dto.userIds, true);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post('bulk/deactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Bulk deactivate users (Organization OWNER/ADMIN only)',
  })
  @ApiOkResponse({ description: 'Number of users updated' })
  bulkDeactivate(@Body() dto: BulkUserIdsDto) {
    return this.bulkService.setActiveStatus(dto.userIds, false);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post('bulk/assign-role')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Bulk assign a platform role to users (Organization OWNER/ADMIN only)',
  })
  @ApiOkResponse({ description: 'Number of users updated' })
  bulkAssignRole(@Body() dto: BulkAssignRoleDto) {
    return this.bulkService.assignRole(dto.userIds, dto.role);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post('bulk/assign-department')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Bulk assign a department (within an organization) to users (Organization OWNER/ADMIN only)',
  })
  @ApiOkResponse({ description: 'Number of users updated' })
  bulkAssignDepartment(@Body() dto: BulkAssignDepartmentDto) {
    return this.bulkService.assignDepartment(
      dto.userIds,
      dto.organizationId,
      dto.departmentId,
    );
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post('bulk/export')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Export users as CSV (Organization OWNER/ADMIN only)',
  })
  @ApiOkResponse({ description: 'CSV file' })
  async bulkExport(@Body() dto: { userIds?: string[] }, @Res() res: Response) {
    const csv = await this.bulkService.exportUsers(dto?.userIds);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="users-export.csv"',
    );
    res.send(csv);
  }

  // -- Self-service "me" sub-resources (unchanged, no org-role restriction) --

  @Get('me/profile')
  @ApiOperation({ summary: "Get the current user's profile" })
  @ApiOkResponse({ description: 'User profile' })
  getMyProfile(@Req() req: AuthenticatedRequest) {
    return this.profileService.getProfile(req.user.id);
  }

  @Patch('me/profile')
  @ApiOperation({ summary: "Update the current user's profile" })
  @ApiOkResponse({ description: 'Updated profile' })
  updateMyProfile(
    @Body() dto: UpdateProfileDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.updateProfile(
      req.user.id,
      dto,
      extractRequestMeta(req),
    );
  }

  @Get('me/contact')
  @ApiOperation({ summary: "Get the current user's contact information" })
  @ApiOkResponse({ description: 'Contact information' })
  getMyContact(@Req() req: AuthenticatedRequest) {
    return this.profileService.getContact(req.user.id);
  }

  @Patch('me/contact')
  @ApiOperation({ summary: "Update the current user's contact information" })
  @ApiOkResponse({ description: 'Updated contact information' })
  updateMyContact(
    @Body() dto: UpdateContactDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.updateContact(req.user.id, dto);
  }

  @Get('me/addresses')
  @ApiOperation({ summary: "List the current user's addresses" })
  @ApiOkResponse({ description: 'List of addresses' })
  listMyAddresses(@Req() req: AuthenticatedRequest) {
    return this.profileService.listAddresses(req.user.id);
  }

  @Post('me/addresses')
  @ApiOperation({ summary: 'Add a new address' })
  @ApiCreatedResponse({ description: 'Address created' })
  createMyAddress(
    @Body() dto: CreateAddressDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.createAddress(req.user.id, dto);
  }

  @Patch('me/addresses/:addressId')
  @ApiOperation({ summary: 'Update an address' })
  @ApiOkResponse({ description: 'Address updated' })
  updateMyAddress(
    @Param('addressId') addressId: string,
    @Body() dto: UpdateAddressDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.updateAddress(req.user.id, addressId, dto);
  }

  @Delete('me/addresses/:addressId')
  @ApiOperation({ summary: 'Delete an address' })
  @ApiOkResponse({ description: 'Address deleted' })
  deleteMyAddress(
    @Param('addressId') addressId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.deleteAddress(req.user.id, addressId);
  }

  @Get('me/preferences')
  @ApiOperation({ summary: "Get the current user's preferences" })
  @ApiOkResponse({ description: 'User preferences' })
  getMyPreferences(@Req() req: AuthenticatedRequest) {
    return this.profileService.getPreferences(req.user.id);
  }

  @Patch('me/preferences')
  @ApiOperation({ summary: "Update the current user's preferences" })
  @ApiOkResponse({ description: 'Updated preferences' })
  updateMyPreferences(
    @Body() dto: UpdatePreferencesDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.updatePreferences(req.user.id, dto);
  }

  @Get('me/presence')
  @ApiOperation({ summary: "Get the current user's presence status" })
  @ApiOkResponse({ description: 'Presence status' })
  getMyPresence(@Req() req: AuthenticatedRequest) {
    return this.profileService.getPresence(req.user.id);
  }

  @Patch('me/presence')
  @ApiOperation({ summary: "Set the current user's presence status" })
  @ApiOkResponse({ description: 'Updated presence status' })
  updateMyPresence(
    @Body() dto: UpdatePresenceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.updatePresence(req.user.id, dto);
  }

  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file', avatarUploadOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: "Upload (or replace) the current user's avatar" })
  @ApiCreatedResponse({ description: 'Avatar uploaded' })
  uploadMyAvatar(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.setAvatar(req.user.id, file.filename);
  }

  @Delete('me/avatar')
  @ApiOperation({ summary: "Delete the current user's avatar" })
  @ApiOkResponse({ description: 'Avatar deleted' })
  deleteMyAvatar(@Req() req: AuthenticatedRequest) {
    return this.profileService.deleteAvatar(req.user.id);
  }

  @Get('me/activity')
  @ApiOperation({ summary: "Get the current user's activity timeline" })
  @ApiOkResponse({ description: 'Recent audited activity events' })
  getMyActivity(
    @Req() req: AuthenticatedRequest,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ) {
    return this.activityService.getTimeline(req.user.id, limit);
  }
}
