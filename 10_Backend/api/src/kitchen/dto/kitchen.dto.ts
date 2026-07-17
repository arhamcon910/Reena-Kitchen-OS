import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEnum,
  MinLength,
  MaxLength,
} from 'class-validator';
import { KitchenType } from '@prisma/client';

export class CreateKitchenDto {
  @ApiProperty({ description: 'The household this kitchen belongs to' })
  @IsString()
  householdId: string;

  @ApiProperty({ example: 'Main Kitchen' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({
    enum: KitchenType,
    required: false,
    default: KitchenType.MAIN,
  })
  @IsOptional()
  @IsEnum(KitchenType)
  type?: KitchenType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  location?: string;
}

export class UpdateKitchenDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiProperty({ enum: KitchenType, required: false })
  @IsOptional()
  @IsEnum(KitchenType)
  type?: KitchenType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  location?: string;
}
