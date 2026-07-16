import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsObject } from 'class-validator';
import { MeasurementUnits } from '@prisma/client';

export class UpdateOrganizationSettingsDto {
  @ApiProperty({ example: 'dark', required: false })
  @IsOptional()
  @IsString()
  theme?: string;

  @ApiProperty({ example: 'DD/MM/YYYY', required: false })
  @IsOptional()
  @IsString()
  dateFormat?: string;

  @ApiProperty({ example: '12h', required: false })
  @IsOptional()
  @IsString()
  timeFormat?: string;

  @ApiProperty({ enum: MeasurementUnits, required: false })
  @IsOptional()
  @IsEnum(MeasurementUnits)
  measurementUnits?: MeasurementUnits;

  @ApiProperty({
    example: { email: true, push: false },
    required: false,
    description: 'Free-form notification preference map',
  })
  @IsOptional()
  @IsObject()
  notificationPreferences?: Record<string, unknown>;
}
