import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { OAuthClient } from './entities/client.entity';
import { AuthorizationCode } from './entities/authorization-code.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { OAuthConsent } from './entities/consent.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([OAuthClient, AuthorizationCode, RefreshToken, OAuthConsent]),
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [OAuthController],
  providers: [OAuthService],
  exports: [OAuthService],
})
export class OAuthModule {} 