import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsObject,
  IsInt,
  Min,
} from 'class-validator';

export class UpdateHouseholdSettingsDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  mealPlanningEnabled?: boolean;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  shoppingListAutoGenerate?: boolean;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  notificationPreferences?: Record<string, unknown>;
  @ApiProperty({ required: false, example: 'MONDAY' })
  @IsOptional()
  @IsString()
  weekStartDay?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  defaultServingSize?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsString() currency?: string;
}
