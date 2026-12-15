import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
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
    this.poller = setInterval(() => {
      void this.dispatchDue().catch(() => {
        this.logger.error('Email outbox polling failed');
      });
    }, POLL_INTERVAL_MS);
    this.poller.unref();
  }

  onModuleDestroy() {
    if (this.poller) clearInterval(this.poller);
  }

  async sendQueuedDelivery(deliveryId: string): Promise<void> {
    const now = new Date();
    const delivery = await this.prisma.emailDelivery.findUnique({
      where: { id: deliveryId },
      include: { challenge: true },
    });

    if (!delivery || delivery.status !== EmailDeliveryStatus.QUEUED) return;
    if (
      delivery.challenge.status !== 'ACTIVE' ||
      delivery.challenge.expiresAt <= now
    ) {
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
      return;
    }

    // The SENDING transition is the atomic claim: only one API instance can
    // deliver this outbox row at a time.
    const claim = await this.prisma.emailDelivery.updateMany({
      where: {
        id: delivery.id,
        status: EmailDeliveryStatus.QUEUED,
        OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
        challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } },
      },
      data: {
        status: EmailDeliveryStatus.SENDING,
        attemptCount: { increment: 1 },
      },
    });
    if (claim.count !== 1) return;

    const attemptCount = delivery.attemptCount + 1;
    let payload: ReturnType<OutboxPayloadCipher['decrypt']>;
    try {
      payload = this.cipher.decrypt(
        delivery.payloadKeyVersion ?? 0,
        delivery.encryptedPayload ?? new Uint8Array(),
      );
    } catch {
      await this.prisma.emailDelivery.updateMany({
        where: { id: delivery.id, status: EmailDeliveryStatus.SENDING },
        data: {
          status: EmailDeliveryStatus.FAILED,
          failedAt: new Date(),
          lastErrorCategory: 'outbox_payload_unavailable',
        },
      });
      return;
    }

    let providerMessageId: string | undefined;
    try {
      const sent = await this.provider.send({
        ...payload,
        idempotencyKey: delivery.idempotencyKey,
      });
      providerMessageId = sent.providerMessageId;

      await this.prisma.$transaction(async (tx) => {
        await lockProviderMessageId(tx, sent.providerMessageId);
        await tx.emailDelivery.update({
          where: { id: delivery.id },
          data: {
            status: EmailDeliveryStatus.ACCEPTED,
            providerMessageId: sent.providerMessageId,
            acceptedAt: new Date(),
            failedAt: null,
            lastErrorCategory: null,
            nextAttemptAt: null,
          },
        });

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
      });
    } catch (error) {
      const failure = classifyFailure(error);
      const backoffMs = Math.min(2_000 * 2 ** (attemptCount - 1), 60_000);
      const retryAt = new Date(Date.now() + backoffMs);
      const canRetry =
        failure.retryable &&
        attemptCount < MAX_DELIVERY_ATTEMPTS &&
        retryAt < delivery.challenge.expiresAt;

      await this.prisma.emailDelivery.updateMany({
        where: { id: delivery.id, status: EmailDeliveryStatus.SENDING },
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
        },
      });
    }
  }

  private async dispatchDue(): Promise<void> {
    const now = new Date();
    const staleSendingBefore = new Date(now.getTime() - SENDING_LEASE_MS);

    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.SENDING,
        updatedAt: { lte: staleSendingBefore },
        attemptCount: { lt: MAX_DELIVERY_ATTEMPTS },
        challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } },
      },
      data: {
        status: EmailDeliveryStatus.QUEUED,
        nextAttemptAt: now,
        lastErrorCategory: 'send_worker_lease_expired',
      },
    });
    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.SENDING,
        updatedAt: { lte: staleSendingBefore },
        attemptCount: { gte: MAX_DELIVERY_ATTEMPTS },
        challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } },
      },
      data: {
        status: EmailDeliveryStatus.UNKNOWN,
        lastErrorCategory: 'send_worker_lease_expired',
      },
    });
    await this.prisma.emailDelivery.updateMany({
      where: {
        status: EmailDeliveryStatus.SENDING,
        updatedAt: { lte: staleSendingBefore },
        challenge: { is: { expiresAt: { lte: now } } },
      },
      data: {
        status: EmailDeliveryStatus.FAILED,
        failedAt: now,
        lastErrorCategory: 'challenge_expired',
      },
    });

    const deliveries = await this.prisma.emailDelivery.findMany({
      where: {
        status: EmailDeliveryStatus.QUEUED,
        OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
        challenge: { is: { status: 'ACTIVE', expiresAt: { gt: now } } },
      },
      select: { id: true },
      orderBy: { queuedAt: 'asc' },
      take: 20,
    });

    for (const delivery of deliveries) {
      await this.sendQueuedDelivery(delivery.id);
    }
  }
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
