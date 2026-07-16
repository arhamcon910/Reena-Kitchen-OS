import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'The refresh token issued at login/last refresh',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
