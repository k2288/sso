import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUrl } from 'class-validator';

export class RegisterClientDto {
  @ApiProperty({
    example: 'My Application',
    description: 'The name of the OAuth client application',
  })
  @IsString()
  name: string;

  @ApiProperty({
    example: 'https://myapp.com/callback',
    description: 'The redirect URI for the OAuth client',
  })
  @IsUrl()
  redirect_uri: string;
} 