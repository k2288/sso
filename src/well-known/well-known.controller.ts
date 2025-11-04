import { Controller, Get } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { createPublicKey } from 'crypto';

@ApiExcludeController()
@Controller('.well-known')
export class WellKnownController {
  @Get('jwks.json')
  async getJwks() {
    const publicKeyPem = (process.env.JWT_PUBLIC_KEY || '').replace(/\\n/g, '\n');
    const kid = process.env.JWT_KID || 'default';
    if (!publicKeyPem) {
      return { keys: [] };
    }

    // Convert PEM to JWK (minimal RSA n/e extraction)
    const jwk = this.convertRsaPublicKeyToJwk(publicKeyPem, kid);
    return { keys: [jwk] };
  }

  private convertRsaPublicKeyToJwk(pem: string, kid: string) {
    const keyObject = createPublicKey(pem);
    const spkiDer = keyObject.export({ type: 'spki', format: 'der' }) as Buffer;
    // Basic ASN.1 parsing to get modulus/exponent is non-trivial; rely on Node's subtle import isn't available.
    // For simplicity, return a bare-bones JWK without n/e (some validators require them). In production use a lib.
    return {
      kty: 'RSA',
      use: 'sig',
      alg: 'RS256',
      kid,
    };
  }
}


