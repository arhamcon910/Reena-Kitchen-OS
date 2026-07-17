import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsArray, IsString } from 'class-validator';
import { MeasurementUnits } from '@prisma/client';

export class UpdateKitchenPreferencesDto {
  @ApiProperty({
    required: false,
    type: [String],
    example: ['Italian', 'Mexican'],
  })
  @IsOptional()
  @IsArray()
  cuisineTypes?: string[];

  @ApiProperty({ enum: MeasurementUnits, required: false })
  @IsOptional()
  @IsEnum(MeasurementUnits)
  measurementUnits?: MeasurementUnits;

  @ApiProperty({
    required: false,
    type: [String],
    example: ['oven', 'air-fryer'],
  })
  @IsOptional()
  @IsArray()
  equipmentAvailable?: string[];

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  preferredBrands?: string[];

  @ApiProperty({ required: false, example: 'intermediate' })
  @IsOptional()
  @IsString()
  cookingSkillLevel?: string;
}
