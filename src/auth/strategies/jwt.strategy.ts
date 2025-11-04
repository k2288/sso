import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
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