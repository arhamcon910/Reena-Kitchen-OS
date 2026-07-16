import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class InvitationTokenDto {
  @ApiProperty({ description: 'The invitation token from the invite link' })
  @IsString()
  @IsNotEmpty()
  token: string;
}
