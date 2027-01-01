import { HttpException, HttpStatus, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordAuthOperation } from '@prisma/client';
import { createHmac } from 'node:crypto';
import { acquireAdvisoryTransactionLock } from '../database/advisory-lock.util';
import { PrismaService } from '../database/prisma.service';

const WINDOW_MS = 15 * 60_000;

export class PasswordRateLimitError extends HttpException {
  constructor(readonly retryAfter: number) {
    super('Too many attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
  }
}

@Injectable()
export class PasswordRateLimitService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  async consume(operation: PasswordAuthOperation, identifier: string, ip: string, legacyPilot = false) {
    const configuredKey = this.config.get<string>('PASSWORD_AUTH_RATE_LIMIT_SECRET');
    const pilotKey = this.config.get<string>('PASSWORD_PILOT_RATE_LIMIT_SECRET');
    const key = legacyPilot ? pilotKey : process.env.NODE_ENV === 'production' ? configuredKey : configuredKey ?? pilotKey;
    if (!key || Buffer.byteLength(key) < 32) {
      throw new ServiceUnavailableException('The local password pilot is not configured');
    }
    const scope = legacyPilot ? 'pilot' : 'member';
    const identifierKey = createHmac('sha256', key).update(`password:${scope}:contact:${identifier}`).digest('hex');
    const ipKey = createHmac('sha256', key).update(`password:${scope}:ip:${ip}`).digest('hex');
    const isRegister = operation === PasswordAuthOperation.REGISTER;
    const prefix = legacyPilot ? 'PASSWORD_PILOT' : 'PASSWORD_AUTH';
    const perIdentifier = this.limit(`${prefix}_${operation}_PER_IDENTIFIER`, isRegister ? 5 : 10);
    const perIp = this.limit(`${prefix}_${operation}_PER_IP`, isRegister ? 20 : 50);

    const retryAfter = await this.prisma.$transaction(async (tx) => {
      const keys = [`password:${scope}:${operation}:id:${identifierKey}`, `password:${scope}:${operation}:ip:${ipKey}`].sort();
      for (const lock of keys) await acquireAdvisoryTransactionLock(tx, lock);

      const now = new Date();
      const cutoff = new Date(now.getTime() - WINDOW_MS);
      const [idAttempts, ipAttempts] = await Promise.all([
        tx.passwordAuthAttempt.findMany({ where: { operation, identifierKey, createdAt: { gt: cutoff } }, orderBy: { createdAt: 'desc' }, take: perIdentifier, select: { createdAt: true } }),
        tx.passwordAuthAttempt.findMany({ where: { operation, ipKey, createdAt: { gt: cutoff } }, orderBy: { createdAt: 'desc' }, take: perIp, select: { createdAt: true } }),
      ]);
      // Use the longer wait when both limits apply. Rejections do not extend the window.
      const expiresAt = Math.max(
        idAttempts[perIdentifier - 1]?.createdAt.getTime() ?? 0,
        ipAttempts[perIp - 1]?.createdAt.getTime() ?? 0,
      ) + WINDOW_MS;
      if (expiresAt > now.getTime()) return Math.max(1, Math.ceil((expiresAt - now.getTime()) / 1000));

      await tx.passwordAuthAttempt.create({ data: { operation, identifierKey, ipKey, createdAt: now } });
      await tx.passwordAuthAttempt.deleteMany({ where: { createdAt: { lte: cutoff } } });
      return 0;
    });

    if (retryAfter > 0) throw new PasswordRateLimitError(retryAfter);
  }

  private limit(name: string, fallback: number) {
    const raw = this.config.get<string>(name);
    if (!raw) return fallback;
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < 1 || value > 1_000) {
      throw new ServiceUnavailableException('The local password pilot is not configured');
    }
    return value;
  }
}
