import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUrl } from 'class-validator';

export class TokenDto {
  @ApiProperty({
    example: 'authorization_code',
    description: 'The grant type (must be authorization_code)',
  })
  @IsString()
  grant_type: string;

  @ApiProperty({
    example: 'abc123...',
    description: 'The authorization code received from the authorize endpoint',
  })
  @IsString()
  code: string;

  @ApiProperty({
    example: 'client_123',
    description: 'The client ID of the OAuth client',
  })
  @IsString()
  client_id: string;

  @ApiProperty({
    example: 'client_secret_123',
    description: 'The client secret of the OAuth client',
  })
  @IsString()
  client_secret: string;

  @ApiProperty({
    example: 'https://myapp.com/callback',
    description: 'The redirect URI used in the authorization request',
  })
  @IsUrl()
  redirect_uri: string;
} 