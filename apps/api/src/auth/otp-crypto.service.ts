import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { OtpPurpose } from '@prisma/client';

@Injectable()
export class OtpCryptoService {
  constructor(private readonly config: ConfigService) {}

  generateCode(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  createVerifier(challengeId: string, purpose: OtpPurpose, code: string): string {
    return this.hmac(challengeId, purpose, code).toString('hex');
  }

  matches(
    challengeId: string,
    purpose: OtpPurpose,
    code: string,
    verifierHex: string | undefined,
  ): boolean {
    const actual = this.hmac(challengeId, purpose, code);
    const expected = Buffer.from(verifierHex ?? '0'.repeat(64), 'hex');
    return expected.length === actual.length && timingSafeEqual(actual, expected);
  }

  private hmac(challengeId: string, purpose: OtpPurpose, code: string): Buffer {
    const secret = this.config.get<string>('OTP_HMAC_SECRET');
    if (!secret || Buffer.byteLength(secret) < 32) {
      throw new ServiceUnavailableException('OTP authentication is not configured');
    }

    return createHmac('sha256', secret)
      .update(`${challengeId}:${purpose}:${code}`, 'utf8')
      .digest();
  }
}
