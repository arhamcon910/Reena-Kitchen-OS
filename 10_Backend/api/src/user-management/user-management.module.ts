import { Module } from '@nestjs/common';
import { UserManagementController } from './user-management.controller';
import { DepartmentsController } from './departments.controller';
import { UserProfileService } from './user-profile.service';
import { DepartmentsService } from './departments.service';
import { UserSearchService } from './user-search.service';
import { BulkOperationsService } from './bulk-operations.service';
import { UserAnalyticsService } from './user-analytics.service';
import { UserActivityService } from './user-activity.service';
import { AuditService } from '../auth/audit/audit.service';
import { TenantGuard } from '../organizations/guards/tenant.guard';
import { OrgRolesGuard } from '../organizations/guards/org-roles.guard';

@Module({
  controllers: [UserManagementController, DepartmentsController],
  providers: [
    UserProfileService,
    DepartmentsService,
    UserSearchService,
    BulkOperationsService,
    UserAnalyticsService,
    UserActivityService,
    // A separate AuditService instance, same pattern used by the
    // Organizations module - AuthModule does not export it.
    AuditService,
    // Reused (not modified) from the Organizations module.
    TenantGuard,
    OrgRolesGuard,
  ],
})
export class UserManagementModule {}
