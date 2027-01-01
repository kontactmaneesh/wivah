import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { previewRecipientAllowlist, runtimeEnvironment } from '../security/hosted-environment';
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

    let runtime;
    try {
      runtime = runtimeEnvironment({
        NODE_ENV: this.config.get<string>('NODE_ENV'),
        VERCEL: this.config.get<string>('VERCEL'),
        VERCEL_ENV: this.config.get<string>('VERCEL_ENV'),
      });
    } catch {
      throw new EmailProviderError('configuration_invalid', false, false);
    }
    if (runtime === 'preview') {
      let allowed: Set<string>;
      try {
        allowed = previewRecipientAllowlist(this.config.get<string>('RESEND_ALLOWED_RECIPIENTS'));
      } catch {
        throw new EmailProviderError('configuration_invalid', false, false);
      }
      if (!allowed.has(input.to.trim().toLowerCase())) {
        throw new EmailProviderError('preview_recipient_not_allowed', false, false);
      }
    }

    if (!apiKey || !from) {
      throw new EmailProviderError('configuration_missing', false);
    }

    try {
      const client = this.resend ?? new Resend(apiKey);
      const { data, error, headers } = await client.emails.send(
        {
          from,
          to: input.to,
          subject: input.subject,
          text: input.text,
          ...(input.html ? { html: input.html } : {}),
        },
        { idempotencyKey: input.idempotencyKey, signal: AbortSignal.timeout(10_000) },
      );

      if (error) {
        const statusCode = error.statusCode;
        const retryAfterMs = readRetryAfter(headers);
        throw new EmailProviderError(
          `resend_${error.name}`,
          statusCode === null || statusCode === 429 || statusCode >= 500,
          statusCode === null || statusCode === 429 || statusCode >= 500,
          retryAfterMs,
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

function readRetryAfter(headers: unknown): number | undefined {
  let value: string | null | undefined;
  if (headers instanceof Headers) value = headers.get('retry-after');
  else if (headers && typeof headers === 'object') {
    const record = headers as Record<string, unknown>;
    const raw = record['retry-after'] ?? record['Retry-After'];
    value = typeof raw === 'string' ? raw : undefined;
  }
  if (!value) return undefined;
  const seconds = Number(value);
  const millis = Number.isFinite(seconds) && seconds >= 0
    ? seconds * 1_000
    : Date.parse(value) - Date.now();
  return Number.isFinite(millis) && millis >= 0 ? Math.min(millis, 24 * 60 * 60_000) : undefined;
}
