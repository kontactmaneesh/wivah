import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { waitUntil } from '@vercel/functions';
import { randomInt, randomUUID } from 'node:crypto';
import { EmailDeliveryStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { acquireAdvisoryTransactionLock } from '../database/advisory-lock.util';
import { OutboxPayloadCipher } from './outbox-payload-cipher.service';
import {
  EMAIL_PROVIDER,
  EmailProvider,
  EmailProviderError,
} from './email.types';

const MAX_DELIVERY_ATTEMPTS = 5;
const POLL_INTERVAL_MS = 2_000;
const SENDING_LEASE_MS = 60_000;

@Injectable()
export class EmailDeliveryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private poller?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: OutboxPayloadCipher,
    @Inject(EMAIL_PROVIDER) private readonly provider: EmailProvider,
  ) {}

  onModuleInit() {
    if (this.configuredHostedRuntime()) return;
    this.poller = setInterval(() => {
      void this.sweepDue().catch(() => {
        this.logger.error('Email outbox polling failed');
      });
    }, POLL_INTERVAL_MS);
    this.poller.unref();
  }

  onModuleDestroy() {
    if (this.poller) clearInterval(this.poller);
  }

  async dispatchAfterCommit(deliveryId: string): Promise<void> {
    const task = this.sendQueuedDelivery(deliveryId).catch(() => {
      this.logger.error('Immediate email dispatch failed');
    });
    if (process.env.VERCEL === '1') {
      waitUntil(task);
      return;
    }
    await task;
  }

  async sweepDue(): Promise<{
    claimed: number;
    queued: number;
    oldestDueAgeSeconds: number | null;
    statusCounts: Record<string, number>;
    complaints: number;
    heartbeat: {
      lastStartedAt: Date | null;
      lastCompletedAt: Date | null;
      lastClaimedCount: number;
      lastQueuedCount: number;
      oldestDueAgeSeconds: number | null;
    } | null;
  }> {
    const now = new Date();
    await this.prisma.emailOutboxSweepState.upsert({
      where: { id: 'primary' },
      create: { id: 'primary', lastStartedAt: now },
      update: { lastStartedAt: now },
    });
    const staleSendingBefore = new Date(now.getTime() - SENDING_LEASE_MS);

    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.SENDING,
        updatedAt: { lte: staleSendingBefore },
        attemptCount: { lt: MAX_DELIVERY_ATTEMPTS },
        OR: [
          { challengeId: null },
          { challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } } },
        ],
      },
      data: {
        status: EmailDeliveryStatus.QUEUED,
        nextAttemptAt: now,
        lastErrorCategory: 'send_worker_lease_expired',
        claimToken: null,
      },
    });
    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.SENDING,
        updatedAt: { lte: staleSendingBefore },
        attemptCount: { gte: MAX_DELIVERY_ATTEMPTS },
        OR: [
          { challengeId: null },
          { challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } } },
        ],
      },
      data: { status: EmailDeliveryStatus.UNKNOWN, lastErrorCategory: 'send_worker_lease_expired', claimToken: null },
    });
    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.SENDING,
        updatedAt: { lte: staleSendingBefore },
        challenge: { is: { expiresAt: { lte: now } } },
      },
      data: { status: EmailDeliveryStatus.SUPPRESSED, lastErrorCategory: 'challenge_expired', claimToken: null },
    });
    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.QUEUED,
        challenge: { is: { expiresAt: { lte: now } } },
      },
      data: { status: EmailDeliveryStatus.SUPPRESSED, lastErrorCategory: 'challenge_expired' },
    });

    const deliveries = await this.prisma.emailDelivery.findMany({
      where: {
        status: EmailDeliveryStatus.QUEUED,
        AND: [
          { OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] },
          { OR: [
            { challengeId: null },
            { challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } } },
          ] },
        ],
      },
      select: { id: true },
      orderBy: { queuedAt: 'asc' },
      take: 20,
    });

    let claimed = 0;
    for (const delivery of deliveries) {
      if (await this.sendQueuedDelivery(delivery.id)) claimed += 1;
    }
    const remaining = await this.prisma.emailDelivery.aggregate({
      where: {
        status: EmailDeliveryStatus.QUEUED,
        AND: [
          { OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] },
          { OR: [
            { challengeId: null },
            { challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } } },
          ] },
        ],
      },
      _count: { _all: true },
    });
    const oldestDue = await this.prisma.$queryRaw<Array<{ queuedAt: Date; nextAttemptAt: Date | null }>>(Prisma.sql`
      SELECT "queuedAt", "nextAttemptAt"
      FROM "email_deliveries"
      WHERE "status" = 'QUEUED'::"EmailDeliveryStatus"
        AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= CURRENT_TIMESTAMP)
        AND (
          "challengeId" IS NULL OR EXISTS (
            SELECT 1 FROM "otp_challenges" c
            WHERE c."id" = "email_deliveries"."challengeId"
              AND c."status" = 'ACTIVE'::"OtpChallengeStatus"
              AND c."expiresAt" > CURRENT_TIMESTAMP
          )
        )
      ORDER BY GREATEST("queuedAt", COALESCE("nextAttemptAt", "queuedAt")) ASC
      LIMIT 1
    `);
    const result = {
      claimed,
      queued: remaining._count._all,
      oldestDueAgeSeconds: oldestDue[0] ? calculateDueAgeSeconds(oldestDue[0], now) : null,
    };
    await this.prisma.emailOutboxSweepState.update({
      where: { id: 'primary' },
      data: {
        lastCompletedAt: new Date(),
        lastClaimedCount: result.claimed,
        lastQueuedCount: result.queued,
        oldestDueAgeSeconds: result.oldestDueAgeSeconds,
      },
    });
    return { ...result, ...(await this.statusSnapshot()) };
  }

  async statusSnapshot() {
    const [statuses, complaints, heartbeat] = await Promise.all([
      this.prisma.emailDelivery.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.emailWebhookEvent.count({ where: { eventType: 'email.complained' } }),
      this.prisma.emailOutboxSweepState.findUnique({ where: { id: 'primary' } }),
    ]);
    return {
      statusCounts: Object.fromEntries(statuses.map(({ status, _count }) => [status, _count._all])),
      complaints,
      heartbeat: heartbeat ? {
        lastStartedAt: heartbeat.lastStartedAt,
        lastCompletedAt: heartbeat.lastCompletedAt,
        lastClaimedCount: heartbeat.lastClaimedCount,
        lastQueuedCount: heartbeat.lastQueuedCount,
        oldestDueAgeSeconds: heartbeat.oldestDueAgeSeconds,
      } : null,
    };
  }

  async sendQueuedDelivery(deliveryId: string): Promise<boolean> {
    const now = new Date();
    const delivery = await this.prisma.emailDelivery.findUnique({
      where: { id: deliveryId },
      include: { challenge: true },
    });

    if (!delivery || delivery.status !== EmailDeliveryStatus.QUEUED) return false;
    if (delivery.challenge && (
      delivery.challenge.status !== 'ACTIVE' ||
      delivery.challenge.expiresAt <= now
    )) {
      await this.prisma.emailDelivery.updateMany({
        where: { id: delivery.id, status: EmailDeliveryStatus.QUEUED },
        data: {
          status: EmailDeliveryStatus.SUPPRESSED,
          lastErrorCategory:
            delivery.challenge.status === 'ACTIVE'
              ? 'challenge_expired'
              : 'challenge_revoked',
        },
      });
      return false;
    }

    // The SENDING transition is the atomic claim: only one API instance can
    // deliver this outbox row at a time.
    const claimToken = randomUUID();
    const claim = await this.prisma.emailDelivery.updateMany({
      where: {
        id: delivery.id,
        status: EmailDeliveryStatus.QUEUED,
        attemptCount: { lt: MAX_DELIVERY_ATTEMPTS },
        AND: [
          { OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }] },
          { OR: [
            { challengeId: null },
            { challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } } },
          ] },
        ],
      },
      data: {
        status: EmailDeliveryStatus.SENDING,
        attemptCount: { increment: 1 },
        claimToken,
      },
    });
    if (claim.count !== 1) return false;

    const claimedDelivery = await this.prisma.emailDelivery.findUnique({
      where: { id: delivery.id },
      select: { attemptCount: true, claimToken: true },
    });
    if (!claimedDelivery || claimedDelivery.claimToken !== claimToken) return false;
    const attemptCount = claimedDelivery.attemptCount;
    let payload: ReturnType<OutboxPayloadCipher['decrypt']>;
    try {
      payload = this.cipher.decrypt(
        delivery.payloadKeyVersion ?? 0,
        delivery.encryptedPayload ?? new Uint8Array(),
      );
    } catch {
      await this.prisma.emailDelivery.updateMany({
        where: { id: delivery.id, status: EmailDeliveryStatus.SENDING, claimToken },
        data: {
          status: EmailDeliveryStatus.FAILED,
          failedAt: new Date(),
          lastErrorCategory: 'outbox_payload_unavailable',
          claimToken: null,
        },
      });
      return true;
    }

    let providerMessageId: string | undefined;
    try {
      const sent = await this.provider.send({
        ...payload,
        idempotencyKey: delivery.idempotencyKey,
      });
      providerMessageId = sent.providerMessageId;

      const finalized = await this.prisma.$transaction(async (tx) => {
        await lockProviderMessageId(tx, sent.providerMessageId);
        const accepted = await tx.emailDelivery.updateMany({
          where: { id: delivery.id, status: EmailDeliveryStatus.SENDING, claimToken },
          data: {
            status: EmailDeliveryStatus.ACCEPTED,
            providerMessageId: sent.providerMessageId,
            acceptedAt: new Date(),
            failedAt: null,
            lastErrorCategory: null,
            nextAttemptAt: null,
            claimToken: null,
          },
        });
        if (accepted.count !== 1) return false;

        // The shared transaction lock ensures a racing webhook is either
        // linked here or sees the provider message ID after this commit.
        const earlyEvents = await tx.emailWebhookEvent.findMany({
          where: { providerMessageId: sent.providerMessageId, deliveryId: null },
          orderBy: { receivedAt: 'asc' },
        });

        for (const event of earlyEvents) {
          await tx.emailWebhookEvent.update({
            where: { id: event.id },
            data: { deliveryId: delivery.id, processedAt: new Date() },
          });
          await applyWebhookStatus(tx, delivery.id, event.eventType);
        }
        return true;
      });
      return finalized;
    } catch (error) {
      const failure = classifyFailure(error);
      const exponentialMs = Math.min(2_000 * 2 ** (attemptCount - 1), 60_000);
      const jitteredMs = Math.floor(exponentialMs * (0.8 + randomInt(0, 401) / 1_000));
      const backoffMs = Math.max(jitteredMs, failure.retryAfterMs ?? 0);
      const retryAt = new Date(Date.now() + backoffMs);
      const canRetry =
        failure.retryable &&
        attemptCount < MAX_DELIVERY_ATTEMPTS &&
        (!delivery.challenge || retryAt < delivery.challenge.expiresAt);

      const updated = await this.prisma.emailDelivery.updateMany({
        where: { id: delivery.id, status: EmailDeliveryStatus.SENDING, claimToken },
        data: {
          status: canRetry
            ? EmailDeliveryStatus.QUEUED
            : failure.outcomeUnknown
              ? EmailDeliveryStatus.UNKNOWN
              : EmailDeliveryStatus.FAILED,
          failedAt: canRetry || failure.outcomeUnknown ? null : new Date(),
          lastErrorCategory: failure.category.slice(0, 100),
          nextAttemptAt: canRetry ? retryAt : null,
          ...(providerMessageId ? { providerMessageId } : {}),
          claimToken: null,
        },
      });
      return updated.count === 1;
    }
  }

  private configuredHostedRuntime() {
    return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  }
}

export function calculateDueAgeSeconds(
  due: { queuedAt: Date; nextAttemptAt: Date | null },
  now: Date,
): number {
  const dueAt = Math.max(due.queuedAt.getTime(), due.nextAttemptAt?.getTime() ?? due.queuedAt.getTime());
  return Math.max(0, Math.floor((now.getTime() - dueAt) / 1_000));
}

export async function applyWebhookStatus(
  tx: Prisma.TransactionClient,
  deliveryId: string,
  eventType: string,
): Promise<void> {
  const nextStatus = statusForWebhook(eventType);
  if (!nextStatus) return;

  const delivery = await tx.emailDelivery.findUnique({
    where: { id: deliveryId },
    select: { status: true },
  });
  if (!delivery) return;

  const terminalStatuses: ReadonlySet<EmailDeliveryStatus> = new Set([
    EmailDeliveryStatus.DELIVERED,
    EmailDeliveryStatus.BOUNCED,
    EmailDeliveryStatus.FAILED,
  ]);
  if (terminalStatuses.has(delivery.status)) return;

  const data: Prisma.EmailDeliveryUpdateInput = { status: nextStatus };
  const now = new Date();
  if (nextStatus === EmailDeliveryStatus.ACCEPTED) data.acceptedAt = now;
  if (nextStatus === EmailDeliveryStatus.DELIVERED) data.deliveredAt = now;
  if (nextStatus === EmailDeliveryStatus.BOUNCED) data.bouncedAt = now;
  if (nextStatus === EmailDeliveryStatus.FAILED) data.failedAt = now;

  await tx.emailDelivery.update({ where: { id: deliveryId }, data });
}

export async function lockProviderMessageId(
  tx: Prisma.TransactionClient,
  providerMessageId: string,
): Promise<void> {
  await acquireAdvisoryTransactionLock(tx, providerMessageId);
}

function classifyFailure(error: unknown): EmailProviderError {
  if (error instanceof EmailProviderError) return error;
  // Unexpected failures may occur after the provider accepted the message.
  return new EmailProviderError('delivery_state_or_provider_error', true, true);
}

function statusForWebhook(eventType: string): EmailDeliveryStatus | undefined {
  switch (eventType) {
    case 'email.sent':
      return EmailDeliveryStatus.ACCEPTED;
    case 'email.delivered':
      return EmailDeliveryStatus.DELIVERED;
    case 'email.bounced':
      return EmailDeliveryStatus.BOUNCED;
    case 'email.failed':
    case 'email.suppressed':
      return EmailDeliveryStatus.FAILED;
    default:
      return undefined;
  }
}
