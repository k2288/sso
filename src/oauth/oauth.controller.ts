import { Controller, Get, Post, Body, Query, UseGuards, Request, UnauthorizedException, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RegisterClientDto } from './dto/register-client.dto';
import { TokenDto } from './dto/token.dto';
import { OAuthService } from './oauth.service';
import { HttpLoggingInterceptor } from 'src/interceptors/http-logging.interceptor';

@ApiTags('OAuth2')
@Controller('oauth')
@UseInterceptors(HttpLoggingInterceptor)
export class OAuthController {
  constructor(private oauthService: OAuthService) {}

  @Post('clients/register')
  @ApiOperation({ summary: 'Register a new OAuth client' })
  @ApiBody({ type: RegisterClientDto })
  @ApiResponse({ 
    status: 201, 
    description: 'Client successfully registered',
    schema: {
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        redirectUri: { type: 'string' },
        clientId: { type: 'string' },
        clientSecret: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  })
  async registerClient(@Body() registerClientDto: RegisterClientDto) {
    return this.oauthService.registerClient(
      registerClientDto.name,
      registerClientDto.redirect_uri,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('authorize')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'OAuth2 authorization endpoint' })
  @ApiQuery({ name: 'client_id', required: true })
  @ApiQuery({ name: 'redirect_uri', required: true })
  @ApiQuery({ name: 'response_type', required: true, enum: ['code'] })
  @ApiQuery({ name: 'scope', required: true })
  @ApiResponse({ 
    status: 200, 
    description: 'Authorization successful',
    schema: {
      properties: {
        redirect_uri: { type: 'string' }
      }
    }
  })
  async authorize(
    @Query('client_id') clientId: string,
    @Query('redirect_uri') redirectUri: string,
    @Query('response_type') responseType: string,
    @Query('scope') scope: string,
    @Request() req,
  ) {
    if (responseType !== 'code') {
      throw new UnauthorizedException('Invalid response_type');
    }

    const code = await this.oauthService.createAuthorizationCode(
      clientId,
      req.user.id,
      scope,
    );

    return { redirect_uri: `${redirectUri}?code=${code}` };
  }

  @Post('token')
  @ApiOperation({ summary: 'OAuth2 token endpoint' })
  @ApiBody({ type: TokenDto })
  @ApiResponse({ 
    status: 200, 
    description: 'Token successfully issued',
    schema: {
      properties: {
        access_token: { type: 'string' },
        token_type: { type: 'string' },
        expires_in: { type: 'number' }
      }
    }
  })
  async token(@Body() tokenDto: TokenDto) {
    if (tokenDto.grant_type !== 'authorization_code') {
      throw new UnauthorizedException('Invalid grant_type');
    }

    const isValid = await this.oauthService.validateClient(
      tokenDto.client_id,
      tokenDto.client_secret,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid client credentials');
    }

    const authCode = await this.oauthService.validateAuthorizationCode(
      tokenDto.code,
      tokenDto.client_id,
    );
    const accessToken = await this.oauthService.createAccessToken(
      authCode.userId,
      authCode.scope,
    );

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 900, // 15 minutes
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('userinfo')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user information' })
  @ApiResponse({ 
    status: 200, 
    description: 'User information retrieved successfully',
    schema: {
      properties: {
        id: { type: 'string' },
        email: { type: 'string' }
      }
    }
  })
  async userinfo(@Request() req) {
    return {
      id: req.user.id,
      email: req.user.email,
    };
  }
} 