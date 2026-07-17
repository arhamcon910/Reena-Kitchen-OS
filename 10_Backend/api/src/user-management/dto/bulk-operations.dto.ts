import { ApiProperty } from '@nestjs/swagger';
import { IsArray, ArrayNotEmpty, IsString, IsEnum } from 'class-validator';
import { Role } from '@prisma/client';

export class BulkUserIdsDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  userIds: string[];
}

export class BulkAssignRoleDto extends BulkUserIdsDto {
  @ApiProperty({ enum: Role })
  @IsEnum(Role)
  role: Role;
}

export class BulkAssignDepartmentDto extends BulkUserIdsDto {
  @ApiProperty()
  @IsString()
  departmentId: string;

  @ApiProperty()
  @IsString()
  organizationId: string;
}
