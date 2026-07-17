import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { EmploymentType, EmploymentStatus } from '@prisma/client';

export class UpdateEmploymentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  departmentId?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  managerId?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  designation?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  employeeId?: string;
  @ApiProperty({ required: false, example: '2024-01-15' })
  @IsOptional()
  @IsDateString()
  joiningDate?: string;
  @ApiProperty({ enum: EmploymentType, required: false })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;
  @ApiProperty({ enum: EmploymentStatus, required: false })
  @IsOptional()
  @IsEnum(EmploymentStatus)
  status?: EmploymentStatus;
}
