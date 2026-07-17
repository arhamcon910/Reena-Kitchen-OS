import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEmail } from 'class-validator';

export class UpdateContactDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  secondaryEmail?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  primaryMobile?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  secondaryMobile?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() whatsapp?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  emergencyContactName?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  emergencyPhone?: string;
}
