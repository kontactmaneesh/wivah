import test from 'node:test';
import assert from 'node:assert/strict';
import { ResendEmailProvider } from '../dist/apps/api/src/email/resend-email.provider.js';

test('Resend request carries the Wivaah display name and configured mailbox', async () => {
  const values = new Map([
    ['RESEND_API_KEY', 'test-key'],
    ['RESEND_FROM_EMAIL', 'Wivaah <verified@example.test>'],
  ]);
  const provider = new ResendEmailProvider({ get: (key) => values.get(key) });
  let sent;
  provider.resend = { emails: { send: async (message, options) => {
    sent = { message, options };
    return { data: { id: 'mock-message-id' }, error: null };
  } } };

  const result = await provider.send({
    to: 'member@example.test',
    subject: 'Your Wivaah verification code',
    text: 'Your Wivaah verification code is 123456.',
    html: '<p>Your Wivaah verification code is <strong>123456</strong>.</p>',
    idempotencyKey: 'mock-idempotency-key',
  });

  assert.equal(sent.message.from, 'Wivaah <verified@example.test>');
  assert.equal(sent.message.to, 'member@example.test');
  assert.equal(sent.message.subject, 'Your Wivaah verification code');
  assert.equal(result.providerMessageId, 'mock-message-id');
});

test('verification payloads include Wivaah copy, expiry, and suppression rules', async () => {
  const { AuthService } = await import('../dist/apps/api/src/auth/auth.service.js');
  const service = Object.create(AuthService.prototype);
  let encryptedPayloads = [];
  let generatedCodeCount = 0;
  service.config = { get: (key) => ({ OTP_TTL_SECONDS: '600', OTP_MAX_VERIFICATION_ATTEMPTS: '5' })[key] };
  service.otpCrypto = {
    localCode: undefined,
    generateCode: () => { generatedCodeCount += 1; return '123456'; },
    createVerifier: () => 'verifier',
  };
  service.outboxCipher = { encrypt: (payload) => { encryptedPayloads.push(payload); return { ciphertext: Buffer.from('payload'), version: 1 }; } };
  const tx = {
    otpChallenge: { create: async () => ({}) },
    emailDelivery: { create: async () => ({}) },
  };
  await service.createChallenge(tx, { email: 'member@example.test', purpose: 'LOGIN', now: new Date() });
  assert.equal(encryptedPayloads[0].subject, 'Your Wivaah verification code');
  assert.match(encryptedPayloads[0].text, /Wivaah verification code is 123456/);
  assert.match(encryptedPayloads[0].text, /expires in 10 minutes/);
  assert.match(encryptedPayloads[0].text, /ignore this email/);
  assert.match(encryptedPayloads[0].html, /<strong>123456<\/strong>/);
  await service.createSuppressedChallenge(tx, { email: 'member@example.test', purpose: 'LOGIN', now: new Date() });
  assert.equal(encryptedPayloads[1].subject, 'Your Wivaah verification code');
  assert.match(encryptedPayloads[1].text, /expires in 10 minutes/);
  assert.equal(generatedCodeCount, 2);
  service.issueChallenge = async () => ({ deliveryId: 'private-delivery' });
  service.emailDelivery = { dispatchAfterCommit: async () => {} };
  for (const response of [
    await service.requestOtp('member@example.test', 'REGISTRATION'),
    await service.resendOtp('member@example.test', 'REGISTRATION'),
  ]) {
    assert.doesNotMatch(JSON.stringify(response), /123456|member@example|private-delivery|verifier|localCode/);
  }
});
