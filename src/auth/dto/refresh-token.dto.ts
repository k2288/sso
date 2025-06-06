import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    example: 'refresh_token_here',
    description: 'The refresh token to use for getting a new access token',
  })
  @IsString()
  refresh_token: string;
} 