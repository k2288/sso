import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUrl } from 'class-validator';

export class TokenDto {
  @ApiProperty({
    example: 'authorization_code',
    description: 'The grant type (must be authorization_code)',
  })
  @IsString()
  @IsIn(['authorization_code', 'refresh_token'])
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

  @ApiProperty({
    example: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
    description: 'The code verifier for PKCE (required when PKCE used).',
    required: false,
  })
  @IsOptional()
  @IsString()
  code_verifier?: string;

  @ApiProperty({
    example: 'r1..',
    description: 'Refresh token for grant_type=refresh_token',
    required: false,
  })
  @IsOptional()
  @IsString()
  refresh_token?: string;
} 