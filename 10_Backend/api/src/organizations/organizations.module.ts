import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { InvitationsService } from './invitations.service';
import { AuditService } from '../auth/audit/audit.service';
import { TenantGuard } from './guards/tenant.guard';
import { OrgRolesGuard } from './guards/org-roles.guard';

@Module({
  imports: [
    // A self-contained JwtModule registration (same secret/expiry config as
    // AuthModule's, read directly from ConfigService) so this module can
    // sign a refreshed access token for the /organizations/switch endpoint
    // without importing or modifying AuthModule.
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService): any => ({
        secret: configService.get<string>(
          'JWT_SECRET',
          'change-me-in-production',
        ),
        signOptions: {
          expiresIn: configService.get<string>('JWT_EXPIRES', '15m'),
        },
      }),
    }),
  ],
  controllers: [OrganizationsController],
  providers: [
    OrganizationsService,
    InvitationsService,
    // A separate AuditService instance (same class as the one used by
    // AuthModule) � AuthModule does not export it, so this module provides
    // its own rather than modifying AuthModule's exports.
    AuditService,
    TenantGuard,
    OrgRolesGuard,
  ],
  exports: [OrganizationsService, TenantGuard, OrgRolesGuard],
})
export class OrganizationsModule {}
