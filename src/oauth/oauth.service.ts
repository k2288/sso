import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { OAuthClient } from './entities/client.entity';
import { JwtService } from '@nestjs/jwt';
import { AuthorizationCode } from './entities/authorization-code.entity';
import { createHash } from 'crypto';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { OAuthConsent } from './entities/consent.entity';

@Injectable()
export class OAuthService {
  private static readonly AUTH_CODE_TTL_SECONDS: number = 600; // 10 minutes
  private static readonly REFRESH_TOKEN_TTL_SECONDS: number = 60 * 60 * 24 * 30; // 30 days

  constructor(
    @InjectRepository(OAuthClient)
    private readonly clientsRepository: Repository<OAuthClient>,
    @InjectRepository(AuthorizationCode)
    private readonly authorizationCodeRepository: Repository<AuthorizationCode>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(OAuthConsent)
    private readonly consentRepository: Repository<OAuthConsent>,
    private readonly jwtService: JwtService,
  ) {}

  async registerClient(name: string, redirectUri: string): Promise<OAuthClient> {
    const clientId = randomBytes(16).toString('hex');
    const clientSecret = randomBytes(32).toString('hex');
    const hashedSecret = await bcrypt.hash(clientSecret, 10);

    const client = this.clientsRepository.create({
      name,
      redirectUri,
      clientId,
      clientSecret: hashedSecret,
      allowedScopes: null,
    });

    const savedClient = await this.clientsRepository.save(client);
    return {
      ...savedClient,
      clientSecret, // Return unhashed secret only once
    };
  }

  async validateScopes(clientId: string, requestedScope: string | undefined): Promise<boolean> {
    if (!requestedScope) {
      return true;
    }
    const client = await this.clientsRepository.findOne({ where: { clientId } });
    if (!client) {
      return false;
    }
    const requested: string[] = requestedScope.split(' ').filter(Boolean);
    if (!client.allowedScopes || client.allowedScopes.trim() === '') {
      return requested.length === 0;
    }
    const allowed: Set<string> = new Set(client.allowedScopes.split(' ').filter(Boolean));
    return requested.every(s => allowed.has(s));
  }

  async hasConsent(userId: string, clientId: string, requestedScope?: string): Promise<boolean> {
    const existing = await this.consentRepository.findOne({ where: { userId, clientId } });
    if (!requestedScope || requestedScope.trim() === '') {
      return !!existing;
    }
    if (!existing || !existing.scopes) {
      return false;
    }
    const granted = new Set(existing.scopes.split(' ').filter(Boolean));
    return requestedScope.split(' ').filter(Boolean).every(s => granted.has(s));
  }

  async grantConsent(userId: string, clientId: string, scopes: string | undefined): Promise<void> {
    const requested: string[] = (scopes || '').split(' ').filter(Boolean);
    const existing = await this.consentRepository.findOne({ where: { userId, clientId } });
    if (!existing) {
      const entity = this.consentRepository.create({ userId, clientId, scopes: requested.join(' ') || null });
      await this.consentRepository.save(entity);
      return;
    }
    const current = new Set((existing.scopes || '').split(' ').filter(Boolean));
    for (const s of requested) current.add(s);
    existing.scopes = Array.from(current).join(' ') || null;
    await this.consentRepository.save(existing);
  }

  async validateClient(clientId: string, clientSecret: string): Promise<boolean> {
    const client = await this.clientsRepository.findOne({ where: { clientId } });
    if (!client) return false;
    return bcrypt.compare(clientSecret, client.clientSecret);
  }

  async validateClientRedirectUri(clientId: string, redirectUri: string): Promise<boolean> {
    const client = await this.clientsRepository.findOne({ where: { clientId } });
    if (!client) return false;
    return client.redirectUri === redirectUri;
  }

  async createAuthorizationCode(params: {
    clientId: string;
    userId: string;
    scope?: string;
    redirectUri: string;
    state?: string;
    codeChallenge?: string | null;
    codeChallengeMethod?: 'S256' | 'plain' | null;
  }): Promise<string> {
    const code: string = randomBytes(32).toString('hex');
    const expiresAt: Date = new Date(Date.now() + OAuthService.AUTH_CODE_TTL_SECONDS * 1000);

    const entity: AuthorizationCode = this.authorizationCodeRepository.create({
      code,
      clientId: params.clientId,
      userId: params.userId,
      scope: params.scope ?? null,
      redirectUri: params.redirectUri,
      state: params.state ?? null,
      codeChallenge: params.codeChallenge ?? null,
      codeChallengeMethod: params.codeChallengeMethod ?? null,
      expiresAt,
    });

    await this.authorizationCodeRepository.save(entity);
    return code;
  }

  async validateAndConsumeAuthorizationCode(params: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier?: string;
  }): Promise<{ userId: string; scope: string | null }>
  {
    const record = await this.authorizationCodeRepository.findOne({ where: { code: params.code } });
    if (!record) {
      throw new UnauthorizedException('Invalid authorization code');
    }

    if (record.isConsumed) {
      throw new UnauthorizedException('Authorization code already used');
    }

    if (record.clientId !== params.clientId) {
      throw new UnauthorizedException('Authorization code client mismatch');
    }

    if (record.redirectUri !== params.redirectUri) {
      throw new UnauthorizedException('Authorization code redirectUri mismatch');
    }

    if (record.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Authorization code expired');
    }

    // PKCE verification if challenge was set
    if (record.codeChallenge) {
      const verifier: string | undefined = params.codeVerifier;
      if (!verifier) {
        throw new UnauthorizedException('code_verifier is required for PKCE');
      }
      const method: 'S256' | 'plain' = (record.codeChallengeMethod as 'S256' | 'plain') || 'plain';
      const computed = method === 'S256'
        ? this.hashCodeVerifierS256(verifier)
        : verifier;
      if (computed !== record.codeChallenge) {
        throw new UnauthorizedException('Invalid PKCE code_verifier');
      }
    }

    // Mark as consumed
    record.isConsumed = true;
    await this.authorizationCodeRepository.save(record);

    return { userId: record.userId, scope: record.scope };
  }

  private hashCodeVerifierS256(verifier: string): string {
    return createHash('sha256').update(verifier).digest('base64url');
  }

  async createAccessToken(userId: string, scope: string | null, clientId: string): Promise<string> {
    const payload: { sub: string; scope?: string } = { sub: userId };
    if (scope) {
      payload.scope = scope;
    }
    const privateKey = (process.env.JWT_PRIVATE_KEY || '').replace(/\\n/g, '\n');
    const kid = process.env.JWT_KID || 'default';
    if (privateKey && privateKey.trim().length > 0) {
      return this.jwtService.sign(payload, {
        algorithm: 'RS256',
        privateKey,
        issuer: process.env.JWT_ISSUER || 'sso',
        audience: clientId,
        header: { kid },
      } as any);
    }
    return this.jwtService.sign(payload, {
      issuer: process.env.JWT_ISSUER || 'sso',
      audience: clientId,
    });
  }

  async createRefreshToken(params: { userId: string; clientId: string; scope?: string | null }): Promise<string> {
    const token: string = randomBytes(48).toString('hex');
    const expiresAt: Date = new Date(Date.now() + OAuthService.REFRESH_TOKEN_TTL_SECONDS * 1000);
    const entity: RefreshToken = this.refreshTokenRepository.create({
      token,
      userId: params.userId,
      clientId: params.clientId,
      scope: params.scope ?? null,
      expiresAt,
      isRevoked: false,
    });
    await this.refreshTokenRepository.save(entity);
    return token;
  }

  async validateAndRotateRefreshToken(params: { refreshToken: string; clientId: string }): Promise<{ userId: string; scope: string | null; newRefreshToken: string }>{
    const existing = await this.refreshTokenRepository.findOne({ where: { token: params.refreshToken } });
    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (existing.isRevoked) {
      throw new UnauthorizedException('Refresh token revoked');
    }
    if (existing.clientId !== params.clientId) {
      throw new UnauthorizedException('Client mismatch for refresh token');
    }
    if (existing.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    // Revoke old token and issue a new one (rotation)
    existing.isRevoked = true;
    await this.refreshTokenRepository.save(existing);

    const newToken = await this.createRefreshToken({
      userId: existing.userId,
      clientId: existing.clientId,
      scope: existing.scope,
    });
    return { userId: existing.userId, scope: existing.scope, newRefreshToken: newToken };
  }
} 