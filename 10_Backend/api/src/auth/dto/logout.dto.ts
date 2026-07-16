import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class LogoutDto {
  @ApiProperty({
    description: 'The refresh token for the session to invalidate',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
