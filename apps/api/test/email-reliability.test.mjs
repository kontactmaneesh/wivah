import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { calculateDueAgeSeconds, EmailDeliveryService } from '../dist/apps/api/src/email/email-delivery.service.js';
import { ResendEmailProvider } from '../dist/apps/api/src/email/resend-email.provider.js';
import { ResendWebhookService } from '../dist/apps/api/src/email/resend-webhook.service.js';
import { EmailProviderError } from '../dist/apps/api/src/email/email.types.js';
import { PasswordAuthService } from '../dist/apps/api/src/auth/password-auth.service.js';
import { Prisma } from '@prisma/client';

const future = () => new Date(Date.now() + 5 * 60_000);

function deliveryFixture({ expiresAt = future(), provider } = {}) {
  const row = {
    id: 'delivery-1', status: 'QUEUED', challengeId: 'challenge-1',
    idempotencyKey: 'stable-idempotency-key', encryptedPayload: Buffer.from('payload'),
    payloadKeyVersion: 1, attemptCount: 0, nextAttemptAt: null,
    challenge: { status: 'ACTIVE', expiresAt },
  };
  let providerCalls = 0;
  const tx = {
    $queryRaw: async () => [{ acquired: 1 }],
    emailDelivery: {
      updateMany: async ({ where, data }) => {
        if (where.id !== row.id || where.status !== row.status || where.claimToken !== row.claimToken) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
      findUnique: async () => ({ status: row.status }),
    },
    emailWebhookEvent: { findMany: async () => [], update: async () => ({}) },
  };
  const prisma = {
    emailDelivery: {
      findUnique: async ({ select } = {}) => select ? { attemptCount: row.attemptCount, claimToken: row.claimToken } : ({ ...row, challenge: { ...row.challenge } }),
      updateMany: async ({ where, data }) => {
        if (where.id && where.id !== row.id) return { count: 0 };
        if (where.status && where.status !== row.status) return { count: 0 };
        if (where.claimToken !== undefined && where.claimToken !== row.claimToken) return { count: 0 };
        if (where.attemptCount?.lt !== undefined && row.attemptCount >= where.attemptCount.lt) return { count: 0 };
        if (where.AND && row.nextAttemptAt && row.nextAttemptAt > new Date()) return { count: 0 };
        if (data.status) row.status = data.status;
        if (data.attemptCount?.increment) row.attemptCount += data.attemptCount.increment;
        if ('nextAttemptAt' in data) row.nextAttemptAt = data.nextAttemptAt;
        if ('claimToken' in data) row.claimToken = data.claimToken;
        return { count: 1 };
      },
    },
    $transaction: async (callback) => callback(tx),
  };
  const emailProvider = {
    send: async (input) => {
      providerCalls += 1;
      return provider ? provider(input, row) : { providerMessageId: 'resend-1' };
    },
  };
  const cipher = { decrypt: () => ({ to: 'member@example.test', subject: 'OTP', text: 'code body' }) };
  return {
    service: new EmailDeliveryService(prisma, cipher, emailProvider),
    row,
    get providerCalls() { return providerCalls; },
  };
}

test('concurrent immediate and sweep claims send once with the stable delivery key', async () => {
  const fixture = deliveryFixture({ provider: async (input) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(input.idempotencyKey, 'stable-idempotency-key');
    return { providerMessageId: 'resend-1' };
  } });
  await Promise.all([
    fixture.service.sendQueuedDelivery('delivery-1'),
    fixture.service.sendQueuedDelivery('delivery-1'),
  ]);
  assert.equal(fixture.providerCalls, 1);
  assert.equal(fixture.row.status, 'ACCEPTED');
});

test('a stale sender cannot overwrite a newer claim owner delivery state', async () => {
  let releaseFirst;
  let calls = 0;
  const fixture = deliveryFixture({ provider: async () => {
    calls += 1;
    if (calls === 1) return new Promise((resolve) => { releaseFirst = () => resolve({ providerMessageId: 'resend-old' }); });
    return { providerMessageId: 'resend-new' };
  } });
  const stale = fixture.service.sendQueuedDelivery('delivery-1');
  while (!releaseFirst) await new Promise((resolve) => setImmediate(resolve));
  fixture.row.status = 'QUEUED';
  fixture.row.claimToken = null;
  await fixture.service.sendQueuedDelivery('delivery-1');
  assert.equal(fixture.row.status, 'ACCEPTED');
  assert.equal(fixture.row.providerMessageId, 'resend-new');
  releaseFirst();
  await stale;
  assert.equal(fixture.row.status, 'ACCEPTED');
  assert.equal(fixture.row.providerMessageId, 'resend-new');
});

test('expired OTP deliveries are suppressed before provider dispatch', async () => {
  const fixture = deliveryFixture({ expiresAt: new Date(Date.now() - 1_000) });
  await fixture.service.sendQueuedDelivery('delivery-1');
  assert.equal(fixture.providerCalls, 0);
  assert.equal(fixture.row.status, 'SUPPRESSED');
});

test('outbox overdue age starts at the due retry time rather than original enqueue time', () => {
  const now = new Date('2027-01-01T12:00:00Z');
  assert.equal(calculateDueAgeSeconds({
    queuedAt: new Date('2027-01-01T10:00:00Z'),
    nextAttemptAt: new Date('2027-01-01T11:59:00Z'),
  }, now), 60);
  assert.equal(calculateDueAgeSeconds({
    queuedAt: new Date('2027-01-01T11:00:00Z'), nextAttemptAt: null,
  }, now), 3_600);
});

test('password reset notice is dispatched only after the reset transaction commits', async () => {
  const proof = {
    id: 'proof-1', email: 'member@example.test', purpose: 'RECOVERY', consumedAt: null,
    revokedAt: null, expiresAt: future(), userId: 'user-1',
    user: { id: 'user-1', status: 'ACTIVE', passwordHash: 'old-hash', email: 'member@example.test',
      emailVerifiedAt: new Date(), roles: [{ role: 'MEMBER' }] },
  };
  let committed = false;
  let noticeDelivery;
  const tx = {
    $queryRaw: async () => [{ acquired: 1 }],
    authenticationProof: {
      findUnique: async () => proof,
      updateMany: async () => ({ count: 1 }),
    },
    user: { update: async () => ({}) },
    session: { updateMany: async () => ({ count: 1 }) },
    emailDelivery: {
      create: async ({ data }) => { noticeDelivery = { ...data, id: 'notice-1' }; return noticeDelivery; },
      updateMany: async ({ where, data }) => {
        if (where.status !== noticeDelivery.status || where.claimToken !== noticeDelivery.claimToken) return { count: 0 };
        Object.assign(noticeDelivery, data);
        return { count: 1 };
      },
      findUnique: async () => ({ ...noticeDelivery, challenge: null }),
    },
    emailWebhookEvent: { findMany: async () => [] },
  };
  const prisma = {
    $transaction: async (callback) => {
      const result = await callback(tx);
      committed = true;
      return result;
    },
    emailDelivery: {
      findUnique: async () => ({ ...noticeDelivery, challenge: null }),
      updateMany: async ({ where, data }) => {
        if (where.status !== noticeDelivery.status || where.claimToken !== noticeDelivery.claimToken) return { count: 0 };
        Object.assign(noticeDelivery, data);
        return { count: 1 };
      },
    },
  };
  const emailDelivery = new EmailDeliveryService(prisma, { decrypt: () => ({ to: 'member@example.test', subject: 'reset', text: 'notice' }) }, {
    send: async () => {
      assert.equal(committed, true);
      return { providerMessageId: 'notice-message' };
    },
  });
  const service = new PasswordAuthService(prisma, {}, { encrypt: () => ({ ciphertext: Buffer.from('payload'), version: 1 }) }, emailDelivery);
  await service.completePasswordProof('proof-token', 'a sufficiently long private phrase', 'RECOVERY');
  assert.equal(noticeDelivery.status, 'ACCEPTED');
});

test('transient failures honor Retry-After and remain the same outbox delivery', async () => {
  let attempts = 0;
  const fixture = deliveryFixture({ provider: async (input) => {
    attempts += 1;
    assert.equal(input.idempotencyKey, 'stable-idempotency-key');
    if (attempts === 1) throw new EmailProviderError('resend_rate_limited', false, true, 30_000);
    return { providerMessageId: 'resend-1' };
  } });
  await fixture.service.sendQueuedDelivery('delivery-1');
  assert.equal(fixture.row.status, 'QUEUED');
  assert.ok(fixture.row.nextAttemptAt.getTime() >= Date.now() + 29_000);
  fixture.row.nextAttemptAt = new Date(Date.now() - 1_000);
  await fixture.service.sendQueuedDelivery('delivery-1');
  assert.equal(fixture.row.status, 'ACCEPTED');
  assert.equal(attempts, 2);
});

test('permanent failures stop immediately and ambiguous sends stop after five attempts', async () => {
  const permanent = deliveryFixture({
    provider: async () => { throw new EmailProviderError('provider_rejected', false, false); },
  });
  await permanent.service.sendQueuedDelivery('delivery-1');
  assert.equal(permanent.row.status, 'FAILED');
  assert.equal(permanent.providerCalls, 1);

  const ambiguous = deliveryFixture({
    provider: async () => { throw new EmailProviderError('provider_timeout', true, true); },
  });
  for (let attempt = 0; attempt < 5; attempt += 1) {
    ambiguous.row.nextAttemptAt = new Date(Date.now() - 1_000);
    await ambiguous.service.sendQueuedDelivery('delivery-1');
  }
  assert.equal(ambiguous.providerCalls, 5);
  assert.equal(ambiguous.row.status, 'UNKNOWN');

  const capped = deliveryFixture();
  capped.row.attemptCount = 5;
  await capped.service.sendQueuedDelivery('delivery-1');
  assert.equal(capped.providerCalls, 0);
  assert.equal(capped.row.attemptCount, 5);

  const concurrentFinalAttempt = deliveryFixture({
    provider: async () => { throw new EmailProviderError('provider_rejected', false, false); },
  });
  concurrentFinalAttempt.row.attemptCount = 4;
  await Promise.all([
    concurrentFinalAttempt.service.sendQueuedDelivery('delivery-1'),
    concurrentFinalAttempt.service.sendQueuedDelivery('delivery-1'),
  ]);
  assert.equal(concurrentFinalAttempt.providerCalls, 1);
  assert.equal(concurrentFinalAttempt.row.attemptCount, 5);
  assert.equal(concurrentFinalAttempt.row.status, 'FAILED');
});

test('hosted runtimes do not start the local polling timer', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.VERCEL;
    const production = deliveryFixture();
    production.service.onModuleInit();
    assert.equal(production.service.poller, undefined);
    process.env.NODE_ENV = 'development';
    process.env.VERCEL = '1';
    const preview = deliveryFixture();
    preview.service.onModuleInit();
    assert.equal(preview.service.poller, undefined);
  } finally {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  }
});

function signedHeaders(payload, secret, id, timestamp = String(Math.floor(Date.now() / 1_000))) {
  const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
  const digest = createHmac('sha256', key).update(`${id}.${timestamp}.${payload}`).digest('base64');
  return { id, timestamp, signature: `v1,${digest}` };
}

function webhookFixture() {
  const secret = `whsec_${randomBytes(32).toString('base64')}`;
  const events = new Map();
  const delivery = { id: 'delivery-1', status: 'ACCEPTED' };
  const tx = {
    $queryRaw: async () => [{ acquired: 1 }],
    emailDelivery: {
      findUnique: async () => ({ status: delivery.status }),
      update: async ({ data }) => Object.assign(delivery, data),
    },
    emailWebhookEvent: {
      create: async ({ data }) => {
        if (events.has(data.providerEventId)) {
          throw new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' });
        }
        events.set(data.providerEventId, data);
        return data;
      },
    },
  };
  const prisma = {
    $transaction: async (callback) => callback(tx),
    emailDelivery: { findUnique: async () => ({ id: delivery.id }) },
  };
  const provider = new ResendEmailProvider({ get: () => undefined });
  const service = new ResendWebhookService({ get: () => secret }, prisma, provider);
  return { service, secret, events, delivery };
}

test('signed Resend webhook is deduplicated, order-safe and stores complaints without granting access', async () => {
  const fixture = webhookFixture();
  const event = async (type, id) => {
    const payload = JSON.stringify({ type, data: { email_id: 'resend-1' } });
    return fixture.service.receive(payload, signedHeaders(payload, fixture.secret, id));
  };
  assert.deepEqual(await event('email.delivered', 'evt-delivered'), { received: true });
  assert.equal(fixture.delivery.status, 'DELIVERED');
  assert.deepEqual(await event('email.sent', 'evt-sent-late'), { received: true });
  assert.equal(fixture.delivery.status, 'DELIVERED');
  assert.deepEqual(await event('email.complained', 'evt-complaint'), { received: true });
  assert.equal(fixture.events.size, 3);
  assert.equal(fixture.delivery.status, 'DELIVERED');
  assert.deepEqual(await event('email.delivered', 'evt-delivered'), { received: true, duplicate: true });
});

test('invalid signatures and stale webhook timestamps do not write events', async () => {
  const fixture = webhookFixture();
  const payload = JSON.stringify({ type: 'email.delivered', data: { email_id: 'resend-1' } });
  const bad = signedHeaders(payload, fixture.secret, 'evt-bad');
  await assert.rejects(() => fixture.service.receive(payload, { ...bad, signature: 'v1,invalid' }));
  const stale = signedHeaders(payload, fixture.secret, 'evt-stale', String(Math.floor(Date.now() / 1_000) - 600));
  await assert.rejects(() => fixture.service.receive(payload, stale));
  assert.equal(fixture.events.size, 0);
});

test('preview Resend provider only accepts explicitly allowed recipients', async () => {
  const provider = new ResendEmailProvider({ get: (name) => ({
    VERCEL_ENV: 'preview',
    RESEND_ALLOWED_RECIPIENTS: 'qa@example.test',
    RESEND_API_KEY: `re_${randomBytes(32).toString('base64url')}`,
    RESEND_FROM_EMAIL: 'Wivaah <verify@auth.wivaah.com>',
  })[name] });
  await assert.rejects(() => provider.send({
    to: 'other@example.test', subject: 'test', text: 'test', idempotencyKey: 'stable',
  }), /Email provider request failed/);
});

test('Resend provider passes a bounded abort signal and preserves provider Retry-After', async () => {
  const provider = new ResendEmailProvider({ get: (name) => ({
    RESEND_API_KEY: `re_${randomBytes(32).toString('base64url')}`,
    RESEND_FROM_EMAIL: 'Wivaah <verify@auth.wivaah.com>',
  })[name] });
  const originalFetch = globalThis.fetch;
  let requestOptions;
  globalThis.fetch = async (_url, options) => {
    requestOptions = options;
    return new Response(JSON.stringify({
      name: 'rate_limit_exceeded', message: 'try later', statusCode: 429,
    }), { status: 429, headers: { 'retry-after': '30' } });
  };
  try {
    await assert.rejects(
      () => provider.send({ to: 'qa@example.test', subject: 'test', text: 'test', idempotencyKey: 'stable' }),
      (error) => error.retryAfterMs === 30_000 && error.retryable === true,
    );
    assert.ok(requestOptions.signal instanceof AbortSignal);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
