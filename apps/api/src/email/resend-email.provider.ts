import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import {
  EmailProvider,
  EmailProviderError,
  SendEmailInput,
} from './email.types';

@Injectable()
export class ResendEmailProvider implements EmailProvider {
  private readonly resend?: Resend;

  constructor(private readonly config: ConfigService) {
    const apiKey = config.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : undefined;
  }

  async send(input: SendEmailInput): Promise<{ providerMessageId: string }> {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    const from = this.config.get<string>('RESEND_FROM_EMAIL');

    if (!apiKey || !from) {
      throw new EmailProviderError('configuration_missing', false);
    }

    try {
      const client = this.resend ?? new Resend(apiKey);
      const { data, error } = await client.emails.send(
        {
          from,
          to: input.to,
          subject: input.subject,
          text: input.text,
          ...(input.html ? { html: input.html } : {}),
        },
        { idempotencyKey: input.idempotencyKey },
      );

      if (error) {
        const statusCode = error.statusCode;
        throw new EmailProviderError(
          `resend_${error.name}`,
          statusCode === null || statusCode === 429 || statusCode >= 500,
          statusCode === null || statusCode === 429 || statusCode >= 500,
        );
      }

      if (!data?.id) {
        throw new EmailProviderError('resend_missing_message_id', true);
      }

      return { providerMessageId: data.id };
    } catch (error) {
      if (error instanceof EmailProviderError) {
        throw error;
      }

      // A network error can happen after Resend accepted the request.
      throw new EmailProviderError('resend_network_error', true);
    }
  }

  verifyWebhook(
    payload: string,
    headers: { id: string; timestamp: string; signature: string },
    webhookSecret: string,
  ): unknown {
    // The SDK's verification helper is local and does not use its API key.
    const verifier = this.resend ?? new Resend('local-webhook-verifier');
    return verifier.webhooks.verify({ payload, headers, webhookSecret });
  }
}
