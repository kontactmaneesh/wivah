import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { trustedProxyHops } from '../dist/apps/api/src/security/trusted-proxy.js';
import { validateHostedEnvironment } from '../dist/apps/api/src/security/hosted-environment.js';

const key = () => randomBytes(32).toString('base64');
function hostedEnv(overrides = {}) {
  return {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@db.example.test:5432/app',
    WEB_ORIGIN: 'https://wivaah.com',
    OTP_HMAC_SECRET: key(),
    PASSWORD_AUTH_RATE_LIMIT_SECRET: key(),
    RESEND_API_KEY: `re_${randomBytes(32).toString('base64url')}`,
    RESEND_FROM_EMAIL: 'Wivaah <verify@auth.wivaah.com>',
    RESEND_WEBHOOK_SECRET: `whsec_${key()}`,
    EMAIL_OUTBOX_ENCRYPTION_KEYS: JSON.stringify({ 1: key() }),
    EMAIL_OUTBOX_CURRENT_KEY_VERSION: '1',
    EMAIL_OUTBOX_SWEEP_SECRET: key(),
    TRUST_PROXY_HOPS: '1',
    ...overrides,
  };
}

test('trusted proxy defaults to direct local traffic and requires exact hosted hop configuration', () => {
  assert.equal(trustedProxyHops('development', undefined), 0);
  assert.equal(trustedProxyHops('production', '1'), 1);
  assert.equal(trustedProxyHops('production', '2'), 2);
  assert.throws(() => trustedProxyHops('production', undefined));
  assert.throws(() => trustedProxyHops('production', '3'));
  assert.throws(() => trustedProxyHops('production', '1,2'));
});

test('hosted environment accepts complete isolated production configuration', () => {
  assert.doesNotThrow(() => validateHostedEnvironment(hostedEnv()));
});

test('hosted environment fails closed for bypass flags, secrets, proxy and origins', () => {
  for (const overrides of [
    { LOCAL_DEV_OTP_ENABLED: 'true' },
    { LOCAL_PASSWORD_AUTH_ENABLED: 'true' },
    { ADMIN_PILOT_ENABLED: 'true' },
    { LOCAL_MOCK_MEMBER_ENABLED: 'true' },
    { EMAIL_OUTBOX_SWEEP_SECRET: 'short' },
    { RESEND_API_KEY: 'malformed-provider-key' },
    { RESEND_WEBHOOK_SECRET: 'malformed-webhook-secret' },
    { DATABASE_URL: 'https://not-postgres.test' },
    { OTP_HMAC_SECRET: 'short' },
    { EMAIL_OUTBOX_ENCRYPTION_KEYS: JSON.stringify({ 1: key() + '!' }) },
    { TRUST_PROXY_HOPS: '' },
    { TRUST_PROXY_HOPS: '3' },
    { WEB_ORIGIN: 'http://wivaah.com' },
    { WEB_ORIGIN: 'https://localhost' },
    { WEB_ORIGIN: 'https://wivaah.com/path' },
    { RESEND_FROM_EMAIL: 'Other <verify@auth.wivaah.com>' },
    { EMAIL_OUTBOX_ENCRYPTION_KEYS: JSON.stringify({ 1: 'broken' }) },
    { VERCEL: '1' },
    { VERCEL: '1', VERCEL_ENV: 'development' },
    { VERCEL_ENV: 'production-like' },
  ]) {
    assert.throws(() => validateHostedEnvironment(hostedEnv(overrides)), /configuration is invalid/);
  }
});

test('local development keeps hosted-only required secrets optional', () => {
  assert.doesNotThrow(() => validateHostedEnvironment({ NODE_ENV: 'development' }));
});

test('preview hosting requires a well-formed explicit recipient allowlist', () => {
  assert.doesNotThrow(() => validateHostedEnvironment(hostedEnv({
    VERCEL_ENV: 'preview', RESEND_ALLOWED_RECIPIENTS: 'qa@example.test, owner@example.test',
  })));
  assert.throws(() => validateHostedEnvironment(hostedEnv({ VERCEL_ENV: 'preview' })));
  assert.throws(() => validateHostedEnvironment(hostedEnv({
    VERCEL_ENV: 'preview', RESEND_ALLOWED_RECIPIENTS: 'not-an-email',
  })));
  assert.throws(() => validateHostedEnvironment(hostedEnv({
    VERCEL_ENV: 'preview', RESEND_ALLOWED_RECIPIENTS: 'qa@example.test, QA@example.test',
  })));
  assert.throws(() => validateHostedEnvironment(hostedEnv({
    VERCEL_ENV: 'preview', RESEND_ALLOWED_RECIPIENTS: 'qa@example.test,',
  })));
});
