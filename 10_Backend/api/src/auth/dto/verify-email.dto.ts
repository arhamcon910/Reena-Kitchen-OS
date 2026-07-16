import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({
    description: 'The email verification token from the verification link',
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}
