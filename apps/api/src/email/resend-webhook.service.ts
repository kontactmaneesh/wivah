import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ResendEmailProvider } from './resend-email.provider';
import {
  applyWebhookStatus,
  lockProviderMessageId,
} from './email-delivery.service';

interface ResendWebhookPayload {
  type?: unknown;
  data?: { email_id?: unknown };
}

@Injectable()
export class ResendWebhookService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly resend: ResendEmailProvider,
  ) {}

  async receive(
    rawPayload: string,
    headers: { id: string; timestamp: string; signature: string },
  ): Promise<{ received: true; duplicate?: true }> {
    const webhookSecret = this.config.get<string>('RESEND_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new ServiceUnavailableException('Email webhooks are not configured');
    }

    let payload: ResendWebhookPayload;
    try {
      payload = this.resend.verifyWebhook(
        rawPayload,
        headers,
        webhookSecret,
      ) as ResendWebhookPayload;
    } catch {
      throw new BadRequestException('Invalid webhook signature');
    }

    if (
      typeof payload?.type !== 'string' ||
      payload.type.length > 64 ||
      typeof payload.data?.email_id !== 'string' ||
      payload.data.email_id.length === 0 ||
      headers.id.length === 0 ||
      headers.id.length > 255
    ) {
      throw new BadRequestException('Invalid webhook payload');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const providerMessageId = payload.data!.email_id as string;
        await lockProviderMessageId(tx, providerMessageId);
        const delivery = await tx.emailDelivery.findUnique({
          where: { providerMessageId },
          select: { id: true },
        });

        await tx.emailWebhookEvent.create({
          data: {
            providerEventId: headers.id,
            eventType: payload.type as string,
            providerMessageId,
            ...(delivery ? { deliveryId: delivery.id, processedAt: new Date() } : {}),
          },
        });

        if (delivery) {
          await applyWebhookStatus(tx, delivery.id, payload.type as string);
        }
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return { received: true, duplicate: true };
      }
      throw error;
    }

    return { received: true };
  }
}
