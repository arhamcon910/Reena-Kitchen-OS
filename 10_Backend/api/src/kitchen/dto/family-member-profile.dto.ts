import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsArray } from 'class-validator';
import { AgeGroup } from '@prisma/client';

export class UpdateFamilyMemberProfileDto {
  @ApiProperty({ required: false, example: 'Spouse' })
  @IsOptional()
  @IsString()
  relationship?: string;

  @ApiProperty({ enum: AgeGroup, required: false })
  @IsOptional()
  @IsEnum(AgeGroup)
  ageGroup?: AgeGroup;

  @ApiProperty({ required: false, type: [String], example: ['vegetarian'] })
  @IsOptional()
  @IsArray()
  dietaryRestrictions?: string[];

  @ApiProperty({ required: false, type: [String], example: ['peanuts'] })
  @IsOptional()
  @IsArray()
  allergies?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    example: ['Italian', 'Indian'],
  })
  @IsOptional()
  @IsArray()
  favoriteCuisines?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
