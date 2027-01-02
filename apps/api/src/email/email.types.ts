export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey: string;
}

export interface EmailProvider {
  send(input: SendEmailInput): Promise<{ providerMessageId: string }>;
}

export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');

export class EmailProviderError extends Error {
  constructor(
    readonly category: string,
    readonly outcomeUnknown: boolean,
    readonly retryable = outcomeUnknown,
    readonly retryAfterMs?: number,
  ) {
    super('Email provider request failed');
    this.name = 'EmailProviderError';
  }
}
