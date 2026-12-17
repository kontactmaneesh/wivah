import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmailDeliveryStatus,
  OtpChallengeStatus,
  OtpPurpose,
  ProfileGender,
  Prisma,
  SessionStatus,
  UserStatus,
} from '@prisma/client';
import {
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { acquireAdvisoryTransactionLock } from '../database/advisory-lock.util';
import { OutboxPayloadCipher } from '../email/outbox-payload-cipher.service';
import { parseAndValidateBirthDate } from '../profiles/profile-birth-date';
import { OtpCryptoService } from './otp-crypto.service';
import type { VerifyOtpDto } from './otp.dto';

const SEND_WINDOW_MS = 60 * 60_000;
const SESSION_IDLE_MS = 30 * 60_000;
const SESSION_ABSOLUTE_MS = 7 * 24 * 60 * 60_000;
const NEUTRAL_MESSAGE = 'If this email can be used for this action, we will send a verification code.';
const INVALID_OTP_MESSAGE = 'The code is invalid or expired.';
const COUNTED_DELIVERY: Prisma.EmailDeliveryWhereInput = {
  OR: [
    { attemptCount: { gt: 0 } },
    { status: EmailDeliveryStatus.QUEUED },
    { lastErrorCategory: 'local_fixed_code' },
  ],
};

interface IssueResult {
  challengeId: string;
  deliveryId?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otpCrypto: OtpCryptoService,
    private readonly outboxCipher: OutboxPayloadCipher,
    private readonly config: ConfigService,
  ) {}

  async requestOtp(emailInput: string, purpose: OtpPurpose, requestIp?: string) {
    const email = normalizeEmail(emailInput);
    await this.issueChallenge(email, purpose, requestIp);
    return this.neutralResponse();
  }

  async resendOtp(
    emailInput: string,
    purpose: OtpPurpose,
    requestIp?: string,
  ) {
    await this.issueChallenge(normalizeEmail(emailInput), purpose, requestIp);
    return this.neutralResponse();
  }

  async verifyOtp(
    { email: emailInput, purpose, code, signupProfile }: VerifyOtpDto,
    request: { requestIp?: string; userAgent?: string },
  ) {
    if (signupProfile && purpose !== OtpPurpose.REGISTRATION) {
      throw new BadRequestException('Profile details are accepted only during registration');
    }
    const signupRevision = signupProfile && {
      revisionNumber: 1,
      displayName: signupProfile.displayName,
      gender: signupProfile.gender,
      genderDescription: signupProfile.gender === ProfileGender.SELF_DESCRIBED
        ? signupProfile.genderDescription
        : null,
      dateOfBirth: parseAndValidateBirthDate(signupProfile.dateOfBirth),
    };
    const email = normalizeEmail(emailInput);
    const sessionToken = randomBytes(32).toString('base64url');
    const secretHash = createHash('sha256').update(sessionToken).digest('hex');
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      await acquireEmailLock(tx, email);
      const challenge = await tx.otpChallenge.findFirst({
        where: {
          email,
          purpose,
          status: OtpChallengeStatus.ACTIVE,
        },
        orderBy: { createdAt: 'desc' },
      });

      // Perform a fixed-time verifier comparison for unknown email/purpose pairs too.
      const matches = this.otpCrypto.matches(
        challenge?.id ?? randomUUID(),
        purpose,
        code,
        challenge?.verifierHash,
      );
      const isUsable =
        challenge !== null &&
        challenge.status === OtpChallengeStatus.ACTIVE &&
        challenge.expiresAt > now &&
        challenge.attemptCount < challenge.maxAttempts;

      if (!challenge) return { success: false as const };
      if (!isUsable) {
        if (
          challenge.status === OtpChallengeStatus.ACTIVE &&
          challenge.expiresAt <= now
        ) {
          await tx.otpChallenge.update({
            where: { id: challenge.id },
            data: { status: OtpChallengeStatus.REVOKED, revokedAt: now },
          });
        }
        return { success: false as const };
      }

      if (!matches) {
        const nextAttempts = challenge.attemptCount + 1;
        const locked = nextAttempts >= challenge.maxAttempts;
        await tx.otpChallenge.update({
          where: { id: challenge.id },
          data: {
            attemptCount: nextAttempts,
            ...(locked
              ? { status: OtpChallengeStatus.LOCKED, lockedAt: now }
              : {}),
          },
        });
        return { success: false as const };
      }

      let user = challenge.userId
        ? await tx.user.findUnique({ where: { id: challenge.userId } })
        : null;

      if (challenge.purpose === OtpPurpose.REGISTRATION) {
        user ??= await tx.user.findUnique({ where: { email: challenge.email } });
        if (user && user.email !== challenge.email) {
          await revokeChallenge(tx, challenge.id, now);
          return { success: false as const };
        }
        if (!user) {
          user = await tx.user.create({
            data: {
              email: challenge.email,
              status: UserStatus.ACTIVE,
              emailVerifiedAt: now,
              roles: { create: [{ role: 'MEMBER' }] },
            },
          });
        } else if (
          user.status === UserStatus.PENDING_VERIFICATION &&
          !user.emailVerifiedAt
        ) {
          user = await tx.user.update({
            where: { id: user.id },
            data: { status: UserStatus.ACTIVE, emailVerifiedAt: now },
          });
        } else {
          await revokeChallenge(tx, challenge.id, now);
          return { success: false as const };
        }
      } else if (
        !user ||
        user.email !== challenge.email ||
        user.status !== UserStatus.ACTIVE ||
        user.emailVerifiedAt === null
      ) {
        await revokeChallenge(tx, challenge.id, now);
        return { success: false as const };
      }

      if (signupRevision) {
        await tx.profile.create({
          data: { createdByUserId: user.id, revisions: { create: signupRevision } },
        });
      }

      await tx.otpChallenge.update({
        where: { id: challenge.id },
        data: {
          status: OtpChallengeStatus.CONSUMED,
          consumedAt: now,
          userId: user.id,
        },
      });

      await tx.session.create({
        data: {
          userId: user.id,
          secretHash,
          status: SessionStatus.ACTIVE,
          userAgent: request.userAgent?.slice(0, 512),
          ipAddress: normalizeIp(request.requestIp),
          lastSeenAt: now,
          idleExpiresAt: new Date(now.getTime() + SESSION_IDLE_MS),
          absoluteExpiresAt: new Date(now.getTime() + SESSION_ABSOLUTE_MS),
        },
      });

      return { success: true as const, sessionToken };
    });

    if (!result.success) throw new BadRequestException(INVALID_OTP_MESSAGE);
    return { authenticated: true as const, sessionToken: result.sessionToken };
  }

  private async issueChallenge(
    email: string,
    purpose: OtpPurpose,
    requestIp?: string,
  ): Promise<IssueResult> {
    const ip = normalizeIp(requestIp);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      await acquireRateLimitLocks(tx, email, ip);
      const user = await tx.user.findUnique({ where: { email } });
      const eligible = await this.isEligibleUser(tx, user?.id, email, purpose);
      const windowStart = new Date(now.getTime() - SEND_WINDOW_MS);
      const contactLimit = this.getPositiveInteger(
        'OTP_MAX_SENDS_PER_EMAIL_PER_HOUR',
        5,
      );
      const ipLimit = this.getPositiveInteger(
        'OTP_MAX_SENDS_PER_IP_PER_HOUR',
        20,
      );
      const cooldownMs =
        this.getPositiveInteger('OTP_RESEND_COOLDOWN_SECONDS', 60) * 1_000;
      const [sentForEmail, sentForIp, requestsForIp, lastDelivery] = await Promise.all([
        countDeliveries(tx, { email, windowStart }),
        ip ? countDeliveries(tx, { ip, windowStart }) : Promise.resolve(0),
        ip ? countRequestsFromIp(tx, ip, windowStart) : Promise.resolve(0),
        tx.otpChallenge.findFirst({
          where: {
            email,
            emailDelivery: { is: COUNTED_DELIVERY },
          },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true, id: true, status: true, expiresAt: true },
        }),
      ]);

      const recentChallenge = await tx.otpChallenge.findFirst({
        where: {
          email,
          status: OtpChallengeStatus.ACTIVE,
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      const cooldownActive =
        lastDelivery !== null &&
        now.getTime() - lastDelivery.createdAt.getTime() < cooldownMs;
      const withinLimits =
        sentForEmail < contactLimit &&
        sentForIp < ipLimit &&
        requestsForIp < ipLimit;

      if (!eligible || !withinLimits || cooldownActive) {
        if (recentChallenge) {
          return { challengeId: recentChallenge.id };
        }
        if (ip && requestsForIp >= ipLimit) {
          return { challengeId: randomUUID() };
        }
        const suppressed = await this.createSuppressedChallenge(tx, {
          email,
          purpose,
          requestIp: ip,
          now,
        });
        return { challengeId: suppressed.challengeId };
      }

      await tx.otpChallenge.updateMany({
        where: { email, status: OtpChallengeStatus.ACTIVE },
        data: { status: OtpChallengeStatus.REVOKED, revokedAt: now },
      });

      return this.createChallenge(tx, {
        email,
        purpose,
        userId: user?.id ?? null,
        requestIp: ip,
        now,
      });
    });
  }

  private async createChallenge(
    tx: Prisma.TransactionClient,
    input: {
      email: string;
      purpose: OtpPurpose;
      userId: string | null;
      requestIp?: string;
      now: Date;
    },
  ): Promise<IssueResult> {
    const challengeId = randomUUID();
    const localCode = this.otpCrypto.localCode;
    const code = localCode ?? this.otpCrypto.generateCode();
    const ttlMs = this.getPositiveInteger('OTP_TTL_SECONDS', 300) * 1_000;
    const expiryMinutes = Math.ceil(ttlMs / 60_000);
    const verifierHash = this.otpCrypto.createVerifier(
      challengeId,
      input.purpose,
      code,
    );
    const outbox = localCode ? undefined : this.outboxCipher.encrypt({
      to: input.email,
      subject: 'Your Wivah verification code',
      text: `Your Wivah verification code is ${code}. It expires in ${expiryMinutes} minutes. If you did not request this code, you can ignore this email.`,
      html: `<p>Your Wivah verification code is <strong>${code}</strong>.</p><p>It expires in ${expiryMinutes} minutes. If you did not request this code, you can ignore this email.</p>`,
    });

    await tx.otpChallenge.create({
      data: {
        id: challengeId,
        userId: input.userId,
        email: input.email,
        purpose: input.purpose,
        status: OtpChallengeStatus.ACTIVE,
        verifierHash,
        expiresAt: new Date(input.now.getTime() + ttlMs),
        maxAttempts: this.getPositiveInteger('OTP_MAX_VERIFICATION_ATTEMPTS', 5),
        requestIp: input.requestIp,
      },
    });

    const deliveryId = randomUUID();
    await tx.emailDelivery.create({
      data: {
        id: deliveryId,
        challengeId,
        idempotencyKey: randomUUID(),
        status: outbox ? EmailDeliveryStatus.QUEUED : EmailDeliveryStatus.SUPPRESSED,
        encryptedPayload: outbox && new Uint8Array(outbox.ciphertext),
        payloadKeyVersion: outbox?.version,
        lastErrorCategory: outbox ? undefined : 'local_fixed_code',
      },
    });

    return { challengeId, deliveryId };
  }

  private async isEligibleUser(
    tx: Prisma.TransactionClient,
    userId: string | null | undefined,
    email: string,
    purpose: OtpPurpose,
  ): Promise<boolean> {
    const user = userId
      ? await tx.user.findUnique({ where: { id: userId } })
      : await tx.user.findUnique({ where: { email } });
    if (!user) return purpose === OtpPurpose.REGISTRATION;
    if (user.email !== email) return false;

    if (purpose === OtpPurpose.REGISTRATION) {
      return user.status === UserStatus.PENDING_VERIFICATION && !user.emailVerifiedAt;
    }
    return user.status === UserStatus.ACTIVE && user.emailVerifiedAt !== null;
  }

  private async createSuppressedChallenge(
    tx: Prisma.TransactionClient,
    input: {
      email: string;
      purpose: OtpPurpose;
      requestIp?: string;
      now: Date;
    },
  ): Promise<IssueResult> {
    const challengeId = randomUUID();
    const deliveryId = randomUUID();
    const localCode = this.otpCrypto.localCode;
    // Suppressed requests must never create a challenge usable with the fixed code.
    const code = localCode ? randomUUID() : this.otpCrypto.generateCode();
    const ttlMs = this.getPositiveInteger('OTP_TTL_SECONDS', 300) * 1_000;
    const expiryMinutes = Math.ceil(ttlMs / 60_000);
    const encryptedPayload = localCode ? undefined : this.outboxCipher.encrypt({
      to: input.email,
      subject: 'Your Wivah verification code',
      text: `Your Wivah verification code is ${code}. It expires in ${expiryMinutes} minutes.`,
    });

    await tx.otpChallenge.create({
      data: {
        id: challengeId,
        email: input.email,
        purpose: input.purpose,
        status: OtpChallengeStatus.ACTIVE,
        verifierHash: this.otpCrypto.createVerifier(challengeId, input.purpose, code),
        expiresAt: new Date(input.now.getTime() + ttlMs),
        requestIp: input.requestIp,
      },
    });
    await tx.emailDelivery.create({
      data: {
        id: deliveryId,
        challengeId,
        idempotencyKey: randomUUID(),
        status: EmailDeliveryStatus.SUPPRESSED,
        encryptedPayload: encryptedPayload && new Uint8Array(encryptedPayload.ciphertext),
        payloadKeyVersion: encryptedPayload?.version,
      },
    });

    return { challengeId };
  }

  private neutralResponse() {
    return {
      data: { message: NEUTRAL_MESSAGE },
      meta: { localCode: this.otpCrypto.localCode },
    };
  }

  private getPositiveInteger(name: string, fallback: number): number {
    const configured = this.config.get<string>(name);
    if (configured === undefined || configured === '') return fallback;

    const value = Number(configured);
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new ServiceUnavailableException('OTP authentication is not configured');
    }
    return value;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeIp(ip?: string): string | undefined {
  if (!ip) return undefined;
  const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  return normalized.slice(0, 45);
}

async function countDeliveries(
  tx: Prisma.TransactionClient,
  filter: { email?: string; ip?: string; windowStart: Date },
): Promise<number> {
  return tx.otpChallenge.count({
    where: {
      createdAt: { gte: filter.windowStart },
      ...(filter.email ? { email: filter.email } : {}),
      ...(filter.ip ? { requestIp: filter.ip } : {}),
      emailDelivery: { is: COUNTED_DELIVERY },
    },
  });
}

async function countRequestsFromIp(
  tx: Prisma.TransactionClient,
  ip: string,
  windowStart: Date,
): Promise<number> {
  return tx.otpChallenge.count({
    where: { requestIp: ip, createdAt: { gte: windowStart } },
  });
}

async function acquireRateLimitLocks(
  tx: Prisma.TransactionClient,
  email: string,
  ip?: string,
): Promise<void> {
  const keys = [`otp-email:${email}`, ...(ip ? [`otp-ip:${ip}`] : [])].sort();
  for (const key of keys) {
    await acquireAdvisoryTransactionLock(tx, key);
  }
}

async function acquireEmailLock(
  tx: Prisma.TransactionClient,
  email: string,
): Promise<void> {
  const key = `otp-email:${email}`;
  await acquireAdvisoryTransactionLock(tx, key);
}

async function revokeChallenge(
  tx: Prisma.TransactionClient,
  challengeId: string,
  now: Date,
): Promise<void> {
  await tx.otpChallenge.update({
    where: { id: challengeId },
    data: { status: OtpChallengeStatus.REVOKED, revokedAt: now },
  });
}
