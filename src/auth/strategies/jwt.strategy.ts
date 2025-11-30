import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          // Extract from cookie first
          const cookie = request?.cookies?.Authorization;
          if (cookie) {
            // Cookie format is "Bearer <token>", so extract the token part
            const token = cookie.replace(/^Bearer\s+/, '');
            return token || null;
          }
          return null;
        },
        ExtractJwt.fromAuthHeaderAsBearerToken(), // Fallback to Authorization header
      ]),
      ignoreExpiration: false,
      secretOrKeyProvider: (_req, rawJwt, done) => {
        const publicKey = (process.env.JWT_PUBLIC_KEY || '').replace(/\\n/g, '\n');
        if (publicKey) {
          return done(null, publicKey);
        }
        return done(null, process.env.JWT_SECRET || 'your-secret-key');
      },
      algorithms: ['RS256', 'HS256'],
    });
  }

  async validate(payload: any) {
    return { id: payload.sub, email: payload.email };
  }
} 