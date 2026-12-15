import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export interface EmailOutboxPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

@Injectable()
export class OutboxPayloadCipher {
  constructor(private readonly config: ConfigService) {}

  encrypt(payload: EmailOutboxPayload): { version: number; ciphertext: Buffer } {
    const keys = this.getKeys();
    const version = Number(
      this.config.get<string>('EMAIL_OUTBOX_CURRENT_KEY_VERSION'),
    );
    const key = keys.get(version);
    if (!Number.isSafeInteger(version) || !key) {
      throw new ServiceUnavailableException('Email delivery is not configured');
    }

    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(payload), 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    return { version, ciphertext: Buffer.concat([iv, tag, ciphertext]) };
  }

  decrypt(version: number, ciphertext: Uint8Array): EmailOutboxPayload {
    const key = this.getKeys().get(version);
    if (!key || ciphertext.byteLength < 29) {
      throw new ServiceUnavailableException('Email delivery payload is unavailable');
    }

    try {
      const buffer = Buffer.from(ciphertext);
      const decipher = createDecipheriv('aes-256-gcm', key, buffer.subarray(0, 12));
      decipher.setAuthTag(buffer.subarray(12, 28));
      const plaintext = Buffer.concat([
        decipher.update(buffer.subarray(28)),
        decipher.final(),
      ]).toString('utf8');
      const payload = JSON.parse(plaintext) as EmailOutboxPayload;

      if (
        typeof payload.to !== 'string' ||
        typeof payload.subject !== 'string' ||
        typeof payload.text !== 'string' ||
        (payload.html !== undefined && typeof payload.html !== 'string')
      ) {
        throw new Error('Invalid payload');
      }

      return payload;
    } catch {
      throw new ServiceUnavailableException('Email delivery payload is unavailable');
    }
  }

  private getKeys(): Map<number, Buffer> {
    const configured = this.config.get<string>('EMAIL_OUTBOX_ENCRYPTION_KEYS');
    if (!configured) {
      throw new ServiceUnavailableException('Email delivery is not configured');
    }

    try {
      const entries = JSON.parse(configured) as Record<string, unknown>;
      const keys = new Map<number, Buffer>();
      for (const [versionText, encodedKey] of Object.entries(entries)) {
        const version = Number(versionText);
        if (!Number.isSafeInteger(version) || version < 1 || typeof encodedKey !== 'string') {
          throw new Error('Invalid key ring');
        }
        const key = Buffer.from(encodedKey, 'base64');
        if (key.byteLength !== 32) throw new Error('Invalid key');
        keys.set(version, key);
      }
      return keys;
    } catch {
      throw new ServiceUnavailableException('Email delivery is not configured');
    }
  }
}
