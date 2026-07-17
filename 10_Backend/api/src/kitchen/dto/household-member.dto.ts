import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { HouseholdRole } from '@prisma/client';

export class AddHouseholdMemberDto {
  @ApiProperty({ description: 'User ID to add as a household member' })
  @IsString()
  userId: string;

  @ApiProperty({
    enum: HouseholdRole,
    required: false,
    default: HouseholdRole.ADULT,
  })
  @IsOptional()
  @IsEnum(HouseholdRole)
  role?: HouseholdRole;
}

export class UpdateHouseholdMemberDto {
  @ApiProperty({ enum: HouseholdRole })
  @IsEnum(HouseholdRole)
  role: HouseholdRole;
}
