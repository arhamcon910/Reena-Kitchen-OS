import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class SwitchOrganizationDto {
  @ApiProperty({ description: 'The organization ID to switch context to' })
  @IsString()
  @IsNotEmpty()
  organizationId: string;
}
