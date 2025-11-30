import { Controller, Get, Post, Body, Query, UseGuards, Request, UnauthorizedException, UseInterceptors, Res } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { RegisterClientDto } from './dto/register-client.dto';
import { TokenDto } from './dto/token.dto';
import { OAuthService } from './oauth.service';
import { HttpLoggingInterceptor } from 'src/interceptors/http-logging.interceptor';
import { JwtService } from '@nestjs/jwt';
import { AuthorizeQueryDto } from './dto/authorize-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';


@ApiTags('OAuth2')
@Controller('oauth')
@UseInterceptors(HttpLoggingInterceptor)
export class OAuthController {
  constructor(private oauthService: OAuthService, private jwtService: JwtService) {}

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

  // @UseGuards(JwtAuthGuard) // Removed to allow manual login check
  @Get('authorize')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'OAuth2 authorization endpoint' })
  @ApiQuery({ name: 'client_id', required: true })
  @ApiQuery({ name: 'redirect_uri', required: true })
  @ApiQuery({ name: 'response_type', required: true, enum: ['code'] })
  @ApiQuery({ name: 'scope', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'code_challenge', required: false })
  @ApiQuery({ name: 'code_challenge_method', required: false, enum: ['S256', 'plain'] })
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
    @Query() query: AuthorizeQueryDto,
    @Request() req ,
    @Res() res: Response,
  ) {
    // Manually check Authorization header for JWT
    const cookieAuth: string | undefined = req.cookies?.['Authorization'];
    const authHeader = cookieAuth || req.headers['authorization'] || req.headers['Authorization'];
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      try {
        const publicKey = (process.env.JWT_PUBLIC_KEY || '').replace(/\\n/g, '\n');
        const verifyOptions: any = publicKey ? { algorithms: ['RS256'], publicKey } : { secret: process.env.JWT_SECRET };
        const payload: any = this.jwtService.verify(token, verifyOptions);
        req['user'] = { id: payload.sub || payload.id, email: payload.email };
      } catch (e) {
        req['user'] = undefined;
      }
    }

    // Validate client_id and redirect_uri
    const isClientValid = await this.oauthService.validateClientRedirectUri(query.client_id, query.redirect_uri);
    if (!isClientValid) {
      throw new UnauthorizedException('Invalid client_id or redirect_uri');
    }

    // Validate scope set against client allowed scopes
    const isScopeValid = await this.oauthService.validateScopes(query.client_id, query.scope);
    if (!isScopeValid) {
      throw new UnauthorizedException('Invalid or unauthorized scope');
    }

    if (query.response_type !== 'code') {
      throw new UnauthorizedException('Invalid response_type');
    }

    // Build returnUrl with all current query parameters
    const authorizePath = req.originalUrl || req.url;
    const returnUrl = `${process.env.DOMAIN_URL}${authorizePath}`;

    // Check if user is logged in
    if (!req['user']) {
      // Not logged in, redirect to login page with returnUrl
      const loginUrl = process.env.LOGIN_PAGE_URL;
      if (!loginUrl) {
        throw new UnauthorizedException('Login page URL not configured');
      }
      const params = new URLSearchParams({
        client_id: query.client_id,
        redirect_uri: query.redirect_uri,
        response_type: query.response_type,
        ...(query.scope ? { scope: query.scope } : {}),
        ...(query.state ? { state: query.state } : {}),
        ...(query.code_challenge ? { code_challenge: query.code_challenge } : {}),
        ...(query.code_challenge_method ? { code_challenge_method: query.code_challenge_method } : {}),
        returnUrl: returnUrl,
      } as Record<string, string>);

      return res.redirect(`${loginUrl}?${params.toString()}`);
    }

    // User is logged in, continue with OAuth flow
    const hasConsent = await this.oauthService.hasConsent(req['user'].id, query.client_id, query.scope);
    if (!hasConsent) {
      const consentUrl = process.env.CONSENT_PAGE_URL || process.env.LOGIN_PAGE_URL;
      const params = new URLSearchParams({
        returnUrl: returnUrl,
        client_id: query.client_id,
        redirect_uri: query.redirect_uri,
        response_type: query.response_type,
        ...(query.scope ? { scope: query.scope } : {}),
        ...(query.state ? { state: query.state } : {}),
        ...(query.code_challenge ? { code_challenge: query.code_challenge } : {}),
        ...(query.code_challenge_method ? { code_challenge_method: query.code_challenge_method } : {}),
      });
      return res.redirect(`${consentUrl}?${params.toString()}`);
    }

    const code = await this.oauthService.createAuthorizationCode({
      clientId: query.client_id,
      userId: req['user'].id,
      scope: query.scope,
      redirectUri: query.redirect_uri,
      state: query.state,
      codeChallenge: query.code_challenge,
      codeChallengeMethod: query.code_challenge_method,
    });
    console.log({code});
    const redirectParams = new URLSearchParams({ code, ...(query.state ? { state: query.state } : {}) } as Record<string, string>);
    return res.redirect(`${query.redirect_uri}?${redirectParams.toString()}`);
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
        expires_in: { type: 'number' },
        refresh_token: { type: 'string' }
      }
    }
  })
  async token(@Body() tokenDto: TokenDto) {
    const isValid = await this.oauthService.validateClient(tokenDto.client_id, tokenDto.client_secret);
    if (!isValid) {
      throw new UnauthorizedException('Invalid client credentials');
    }

    if (tokenDto.grant_type === 'authorization_code') {
      const authCode = await this.oauthService.validateAndConsumeAuthorizationCode({
        code: tokenDto.code,
        clientId: tokenDto.client_id,
        redirectUri: tokenDto.redirect_uri,
        codeVerifier: tokenDto.code_verifier,
      });
      const accessToken = await this.oauthService.createAccessToken(authCode.userId, authCode.scope, tokenDto.client_id);
      const refreshToken = await this.oauthService.createRefreshToken({ userId: authCode.userId, clientId: tokenDto.client_id, scope: authCode.scope });
      return {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 900, // 15 minutes
        refresh_token: refreshToken,
      };
    }

    if (tokenDto.grant_type === 'refresh_token') {
      if (!tokenDto.refresh_token) {
        throw new UnauthorizedException('Missing refresh_token');
      }
      const rotated = await this.oauthService.validateAndRotateRefreshToken({ refreshToken: tokenDto.refresh_token, clientId: tokenDto.client_id });
      const accessToken = await this.oauthService.createAccessToken(rotated.userId, rotated.scope, tokenDto.client_id);
      return {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 900, // 15 minutes
        refresh_token: rotated.newRefreshToken,
      };
    }

    throw new UnauthorizedException('Invalid grant_type');
  }

  @UseGuards(JwtAuthGuard)
  @Post('consent')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Grant consent for requested scopes' })
  @ApiBody({ schema: { properties: { client_id: { type: 'string' }, scope: { type: 'string' } } } })
  @ApiResponse({ status: 200, description: 'Consent granted' })
  async grantConsent(@Body() body: { client_id: string; scope?: string }, @Request() req) {
    await this.oauthService.grantConsent(req.user.id, body.client_id, body.scope);
    return { status: 'ok' };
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