import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsObject } from 'class-validator';

export class UpdatePreferencesDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() theme?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() language?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  dateFormat?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  timeFormat?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() timezone?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  notificationSettings?: Record<string, unknown>;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  dashboardLayout?: Record<string, unknown>;
}
