import { Module } from '@nestjs/common';
import { HouseholdsController } from './households.controller';
import { HouseholdMembersController } from './household-members.controller';
import { KitchensController } from './kitchens.controller';
import { HouseholdsService } from './households.service';
import { HouseholdMembersService } from './household-members.service';
import { KitchensService } from './kitchens.service';
import { AuditService } from '../auth/audit/audit.service';
import { TenantGuard } from '../organizations/guards/tenant.guard';
import { OrgRolesGuard } from '../organizations/guards/org-roles.guard';

@Module({
  controllers: [
    HouseholdsController,
    HouseholdMembersController,
    KitchensController,
  ],
  providers: [
    HouseholdsService,
    HouseholdMembersService,
    KitchensService,
    // A separate AuditService instance, same pattern used by the
    // Organizations and User Management modules - AuthModule does not
    // export it.
    AuditService,
    // Reused (not modified) from the Organizations module.
    TenantGuard,
    OrgRolesGuard,
  ],
})
export class KitchenModule {}
