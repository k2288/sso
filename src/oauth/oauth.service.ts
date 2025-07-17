import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { OAuthClient } from './entities/client.entity';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class OAuthService {
  private authorizationCodes: Map<string, any> = new Map();

  constructor(
    @InjectRepository(OAuthClient)
    private clientsRepository: Repository<OAuthClient>,
    private jwtService: JwtService,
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
    });

    const savedClient = await this.clientsRepository.save(client);
    return {
      ...savedClient,
      clientSecret, // Return unhashed secret only once
    };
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

  async createAuthorizationCode(clientId: string, userId: string, scope: string): Promise<string> {
    const code = randomBytes(32).toString('hex');
    this.authorizationCodes.set(code, {
      clientId,
      userId,
      scope,
      createdAt: new Date(),
    });
    return code;
  }

  async validateAuthorizationCode(code: string, clientId: string): Promise<any> {
    const authCode = this.authorizationCodes.get(code);
    if (!authCode || authCode.clientId !== clientId) {
      throw new UnauthorizedException('Invalid authorization code');
    }
    this.authorizationCodes.delete(code);
    return authCode;
  }

  async createAccessToken(userId: string, scope: string): Promise<string> {
    const payload = { sub: userId, scope };
    return this.jwtService.sign(payload);
  }
} 