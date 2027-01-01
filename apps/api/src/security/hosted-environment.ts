const disabledFlags = [
  'LOCAL_DEV_OTP_ENABLED',
  'LOCAL_PASSWORD_AUTH_ENABLED',
  'ADMIN_PILOT_ENABLED',
  'LOCAL_MOCK_MEMBER_ENABLED',
] as const;

export type RuntimeEnvironment = 'local' | 'preview' | 'production';

export function runtimeEnvironment(env: { NODE_ENV?: string; VERCEL?: string; VERCEL_ENV?: string }): RuntimeEnvironment {
  if (env.VERCEL_ENV !== undefined && !['production', 'preview'].includes(env.VERCEL_ENV)) invalid();
  if (env.VERCEL === '1' && env.VERCEL_ENV !== 'production' && env.VERCEL_ENV !== 'preview') invalid();
  if (env.VERCEL_ENV === 'preview') return 'preview';
  if (env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production') return 'production';
  return 'local';
}

export function previewRecipientAllowlist(raw: string | undefined): Set<string> {
  const recipients = (raw ?? '').split(',').map((email) => email.trim().toLowerCase());
  if (recipients.length === 0 || recipients.some((email) => !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      new Set(recipients).size !== recipients.length) invalid();
  return new Set(recipients);
}

export function validateHostedEnvironment(env: NodeJS.ProcessEnv) {
  const runtime = runtimeEnvironment(env);
  if (runtime === 'local') return;
  const required = [
    'DATABASE_URL',
    'WEB_ORIGIN',
    'OTP_HMAC_SECRET',
    'PASSWORD_AUTH_RATE_LIMIT_SECRET',
    'RESEND_API_KEY',
    'RESEND_FROM_EMAIL',
    'RESEND_WEBHOOK_SECRET',
    'EMAIL_OUTBOX_ENCRYPTION_KEYS',
    'EMAIL_OUTBOX_CURRENT_KEY_VERSION',
    'EMAIL_OUTBOX_SWEEP_SECRET',
    'TRUST_PROXY_HOPS',
  ];
  if (required.some((name) => !env[name]?.trim())) invalid();
  if (disabledFlags.some((name) => env[name]?.toLowerCase() === 'true')) invalid();
  if (Buffer.byteLength(env.OTP_HMAC_SECRET!) < 32 ||
      Buffer.byteLength(env.PASSWORD_AUTH_RATE_LIMIT_SECRET!) < 32 ||
      Buffer.byteLength(env.EMAIL_OUTBOX_SWEEP_SECRET!) < 32) invalid();
  if (!/^[1-2]$/.test(env.TRUST_PROXY_HOPS!)) invalid();
  try {
    const database = new URL(env.DATABASE_URL!);
    if (!['postgres:', 'postgresql:'].includes(database.protocol) || !database.hostname) invalid();
  } catch {
    invalid();
  }
  if (!/^re_[A-Za-z0-9_-]{20,}$/.test(env.RESEND_API_KEY!)) invalid();
  if (!/^whsec_[A-Za-z0-9_+/=-]{40,}$/.test(env.RESEND_WEBHOOK_SECRET!) ||
      Buffer.from(env.RESEND_WEBHOOK_SECRET!.slice('whsec_'.length), 'base64').byteLength < 32) invalid();

  try {
    const origin = new URL(env.WEB_ORIGIN!);
    if (origin.protocol !== 'https:' || origin.origin !== env.WEB_ORIGIN ||
        ['localhost', '127.0.0.1', '::1'].includes(origin.hostname)) invalid();
  } catch {
    invalid();
  }

  if (!/^Wivaah <verify@auth\.wivaah\.com>$/i.test(env.RESEND_FROM_EMAIL!)) invalid();
  if (runtime === 'preview') previewRecipientAllowlist(env.RESEND_ALLOWED_RECIPIENTS);
  try {
    const keys = JSON.parse(env.EMAIL_OUTBOX_ENCRYPTION_KEYS!) as Record<string, unknown>;
    const current = Number(env.EMAIL_OUTBOX_CURRENT_KEY_VERSION);
    if (!Number.isSafeInteger(current) || current < 1 || typeof keys[String(current)] !== 'string') invalid();
    for (const [version, encoded] of Object.entries(keys)) {
      if (!/^[1-9]\d*$/.test(version) || typeof encoded !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(encoded) ||
          Buffer.from(encoded, 'base64').toString('base64') !== encoded) invalid();
    }
  } catch {
    invalid();
  }
}

function invalid(): never {
  throw new Error('Hosted authentication and email configuration is invalid');
}
