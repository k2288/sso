import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUrl } from 'class-validator';

/**
 * AuthorizeQueryDto validates query parameters for the /authorize endpoint.
 */
export class AuthorizeQueryDto {
  @ApiProperty({ description: 'Client identifier', example: 'client_123' })
  @IsString()
  client_id: string;

  @ApiProperty({ description: 'Redirect URI registered for the client', example: 'https://myapp.com/callback' })
  @IsUrl()
  redirect_uri: string;

  @ApiProperty({ description: 'Response type', example: 'code', enum: ['code'] })
  @IsIn(['code'])
  response_type: 'code';

  @ApiPropertyOptional({ description: 'Requested scopes (space-delimited)', example: 'openid profile email' })
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiPropertyOptional({ description: 'Opaque value used by client to maintain state', example: 'xyzABC' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ description: 'PKCE Code Challenge', example: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM' })
  @IsOptional()
  @IsString()
  code_challenge?: string;

  @ApiPropertyOptional({ description: 'PKCE Code Challenge Method', example: 'S256', enum: ['S256', 'plain'] })
  @IsOptional()
  @IsIn(['S256', 'plain'])
  code_challenge_method?: 'S256' | 'plain';
}


