import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  IsOptional,
  IsStrongPassword,
} from 'class-validator';

/**
 * Password policy (PKG-0005): minimum 10 characters, at least one
 * uppercase, one lowercase, one number, one special character.
 * Minimum length was not specified in the task spec; 10 was chosen as a
 * reasonable enterprise default � adjust here if a different value is required.
 */
export class RegisterDto {
  @ApiProperty({ example: 'arham@reena.ai' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'StrongPass123!' })
  @IsStrongPassword({
    minLength: 10,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  password: string;

  @ApiProperty({ example: 'Arham', required: false })
  @IsOptional()
  @IsString()
  name?: string;
}
