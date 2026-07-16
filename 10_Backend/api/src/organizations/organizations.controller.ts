import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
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
import { Request } from 'express';
import { OrgRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { extractRequestMeta } from '../auth/utils/request-meta.util';
import { OrganizationsService } from './organizations.service';
import { InvitationsService } from './invitations.service';
import { TenantGuard } from './guards/tenant.guard';
import { OrgRolesGuard } from './guards/org-roles.guard';
import { OrgRoles } from './decorators/org-roles.decorator';
import { CurrentOrganization } from './decorators/current-organization.decorator';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { UpdateOrganizationSettingsDto } from './dto/update-organization-settings.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { InvitationTokenDto } from './dto/invitation-token.dto';
import { SwitchOrganizationDto } from './dto/switch-organization.dto';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: string };
}

@ApiTags('Organizations')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(
    private readonly organizationsService: OrganizationsService,
    private readonly invitationsService: InvitationsService,
  ) {}

  // -- Static routes first � must be declared before the dynamic
  // -- :organizationId routes below to avoid Nest matching "switch" or
  // -- "invitations" as an organization id.

  @Post()
  @ApiOperation({
    summary: 'Create a new organization (creator becomes OWNER)',
  })
  @ApiCreatedResponse({ description: 'Organization created' })
  create(@Body() dto: CreateOrganizationDto, @Req() req: AuthenticatedRequest) {
    return this.organizationsService.create(
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Get()
  @ApiOperation({ summary: 'List organizations the current user belongs to' })
  @ApiOkResponse({ description: 'List of organizations' })
  findAll(@Req() req: AuthenticatedRequest) {
    return this.organizationsService.findAllForUser(req.user.id);
  }

  @Post('switch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Switch active organization context, returns a refreshed access token',
  })
  @ApiOkResponse({
    description: 'New access token reflecting the switched organization',
  })
  switch(@Body() dto: SwitchOrganizationDto, @Req() req: AuthenticatedRequest) {
    return this.organizationsService.switchOrganization(
      req.user,
      dto.organizationId,
      extractRequestMeta(req),
    );
  }

  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an organization invitation' })
  @ApiOkResponse({ description: 'Invitation accepted, membership created' })
  acceptInvitation(
    @Body() dto: InvitationTokenDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.accept(
      dto.token,
      req.user,
      extractRequestMeta(req),
    );
  }

  @Post('invitations/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject an organization invitation' })
  @ApiOkResponse({ description: 'Invitation rejected' })
  rejectInvitation(
    @Body() dto: InvitationTokenDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.reject(
      dto.token,
      req.user,
      extractRequestMeta(req),
    );
  }

  // -- Dynamic :organizationId routes --------------------------------------

  @UseGuards(TenantGuard)
  @Get(':organizationId')
  @ApiOperation({ summary: 'Get organization details' })
  @ApiOkResponse({ description: 'Organization details' })
  findOne(@CurrentOrganization() organization: unknown) {
    return organization;
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':organizationId')
  @ApiOperation({ summary: 'Update organization details' })
  @ApiOkResponse({ description: 'Organization updated' })
  update(
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateOrganizationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.organizationsService.update(
      req.organization!,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER)
  @Delete(':organizationId')
  @ApiOperation({
    summary: 'Soft-delete (archive) an organization � OWNER only',
  })
  @ApiOkResponse({ description: 'Organization deleted' })
  remove(@Req() req: AuthenticatedRequest) {
    return this.organizationsService.softDelete(
      req.organization!,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(TenantGuard)
  @Get(':organizationId/settings')
  @ApiOperation({ summary: 'Get organization settings' })
  @ApiOkResponse({ description: 'Organization settings' })
  getSettings(@Param('organizationId') organizationId: string) {
    return this.organizationsService.getSettings(organizationId);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Patch(':organizationId/settings')
  @ApiOperation({ summary: 'Update organization settings' })
  @ApiOkResponse({ description: 'Settings updated' })
  updateSettings(
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateOrganizationSettingsDto,
  ) {
    return this.organizationsService.updateSettings(organizationId, dto);
  }

  @UseGuards(TenantGuard)
  @Get(':organizationId/members')
  @ApiOperation({ summary: 'List organization members' })
  @ApiOkResponse({ description: 'List of members' })
  listMembers(@Param('organizationId') organizationId: string) {
    return this.organizationsService.listMembers(organizationId);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Delete(':organizationId/members/:memberId')
  @ApiOperation({ summary: 'Remove a member from the organization' })
  @ApiOkResponse({ description: 'Member removed' })
  removeMember(
    @Param('memberId') memberId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.organizationsService.removeMember(
      req.organization!,
      memberId,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post(':organizationId/invitations')
  @ApiOperation({ summary: 'Invite a new member to the organization' })
  @ApiCreatedResponse({ description: 'Invitation sent' })
  invite(@Body() dto: InviteMemberDto, @Req() req: AuthenticatedRequest) {
    return this.invitationsService.invite(
      req.organization!,
      dto,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Get(':organizationId/invitations')
  @ApiOperation({ summary: 'List invitations for the organization' })
  @ApiOkResponse({ description: 'List of invitations' })
  listInvitations(@Param('organizationId') organizationId: string) {
    return this.invitationsService.listForOrganization(organizationId);
  }

  @UseGuards(TenantGuard, OrgRolesGuard)
  @OrgRoles(OrgRole.OWNER, OrgRole.ADMIN)
  @Post(':organizationId/invitations/:invitationId/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend an organization invitation' })
  @ApiOkResponse({ description: 'Invitation resent' })
  resendInvitation(
    @Param('invitationId') invitationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.resend(
      req.organization!,
      invitationId,
      req.user.id,
      extractRequestMeta(req),
    );
  }
}
