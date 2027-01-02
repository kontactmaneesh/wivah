import { EmailDeliveryService } from '../dist/apps/api/src/email/email-delivery.service.js';
import { OutboxPayloadCipher } from '../dist/apps/api/src/email/outbox-payload-cipher.service.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { assertLocalAdminPilot } from '../dist/apps/api/src/admin/admin-pilot.guard.js';
import { dictionary } from '@zxcvbn-ts/language-common';
import pg from 'pg';

const webOrigin = 'http://127.0.0.1:5173';
const password = 'Example passphrase — blue river';
const profile = { displayName: 'Pilot Example', gender: 'WOMAN', dateOfBirth: '1995-04-12' };
const email = () => `pilot-${randomUUID()}@example.test`;

async function createDiscoveryFixture(prisma, {
  name,
  status = 'ACTIVE',
  profileStatus = 'APPROVED',
  visibility = 'REGISTERED_USERS',
  revisionStatus = 'APPROVED',
  city = 'Chennai',
  profession = 'Product designer',
  heightCm = null,
  preferredHeightMinCm = null,
  preferredHeightMaxCm = null,
}) {
  const user = await prisma.user.create({ data: { email: email(), status } });
  const profile = await prisma.profile.create({ data: {
    profileCode: `WV-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`,
    createdByUserId: user.id,
    status: profileStatus,
    visibility,
    revisions: { create: {
      revisionNumber: 1,
      status: revisionStatus,
      displayName: name,
      gender: 'WOMAN',
      dateOfBirth: new Date('1996-02-10T00:00:00.000Z'),
      maritalStatus: 'NEVER_MARRIED',
      countryCode: 'IN',
      city,
      profession,
      highestQualification: 'B.Des.',
      heightCm,
      preferredHeightMinCm,
      preferredHeightMaxCm,
    } },
    sectionVisibilities: { create: [
      { section: 'CAREER', visibility: 'PUBLIC' },
      { section: 'EDUCATION', visibility: 'PUBLIC' },
    ] },
  }, include: { revisions: true } });
  if (profileStatus === 'APPROVED' && revisionStatus === 'APPROVED') {
    await prisma.profile.update({ where: { id: profile.id }, data: { publishedRevisionId: profile.revisions[0].id } });
    if (visibility === 'PUBLIC') {
      await prisma.memberPhoto.create({ data: {
        revisionId: profile.revisions[0].id, processing: 'READY', moderation: 'APPROVED', position: 0,
      } });
    }
  }
  return { userId: user.id, profileId: profile.id };
}

test('password pilot and legacy OTP regression', { timeout: 45_000 }, async (t) => {
  const database = new URL(process.env.DATABASE_URL);
  assert.equal(database.hostname, '127.0.0.1', 'Run this suite against local PostgreSQL');
  assert.equal(database.pathname, '/wivah_dev');
  const name = `wivah_pilot_test_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: database.href });
  await admin.connect();
  t.after(() => admin.end());
  await admin.query(`CREATE DATABASE ${name}`);
  database.pathname = `/${name}`;
  database.search = '';

  const db = new pg.Client({ connectionString: database.href });
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: database.href }) });
  let child, peer, rollback;
  try {
    await db.connect();
    const migrations = new URL('../prisma/migrations/', import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true })).filter((entry) => entry.isDirectory());
    const files = folders.map(({ name: folder }) => folder).sort().map((folder) => new URL(`${folder}/migration.sql`, migrations));
    const pilotMigration = files.find((file) => /local_password_auth/.test(file.pathname));
    assert.match(pilotMigration.pathname, /local_password_auth/);
    const adminMigration = files.find((file) => /local_admin_profile_review/.test(file.pathname));
    assert.match(adminMigration.pathname, /local_admin_profile_review/);
    const memberAuthMigration = files.find((file) => /member_auth_proofs/.test(file.pathname));
    assert.match(memberAuthMigration.pathname, /member_auth_proofs/);
    for (const file of files.slice(0, files.indexOf(pilotMigration))) await db.query(await readFile(file, 'utf8'));

    const legacyId = randomUUID();
    const legacyEmail = email();
    const legacyProfileId = randomUUID();
    await db.query(`INSERT INTO "users" (id,email,"emailVerifiedAt",status,"updatedAt") VALUES ($1,$2,NOW(),'ACTIVE',NOW())`, [legacyId, legacyEmail]);
    await db.query(`INSERT INTO "user_roles" ("userId",role) VALUES ($1,'MEMBER')`, [legacyId]);
    await db.query(`INSERT INTO "profiles" (id,"createdByUserId","updatedAt") VALUES ($1,$2,NOW())`, [legacyProfileId, legacyId]);
    await db.query(`INSERT INTO "profile_revisions" (id,"profileId","revisionNumber","displayName","updatedAt") VALUES ($1,$2,1,'Legacy Example',NOW())`, [randomUUID(), legacyProfileId]);
    const legacySessionId = randomUUID();
    const legacyToken = randomBytes(32).toString('base64url');
    await db.query(`INSERT INTO "sessions" (id,"userId","secretHash","idleExpiresAt","absoluteExpiresAt") VALUES ($1,$2,$3,NOW()+INTERVAL '30 minutes',NOW()+INTERVAL '1 day')`, [legacySessionId, legacyId, createHash('sha256').update(legacyToken).digest('hex')]);
    for (const file of files.slice(files.indexOf(pilotMigration), files.indexOf(memberAuthMigration))) {
      await db.query(await readFile(file, 'utf8'));
    }

    const legacyPasswordId = randomUUID();
    const legacyPasswordEmail = email();
    const legacyPasswordHash = await argon2.hash('A historical pilot password');
    const legacyPasswordProfileId = randomUUID();
    await db.query(`INSERT INTO "users" (id,email,"emailVerifiedAt","passwordHash",status,"updatedAt") VALUES ($1,$2,NOW(),$3,'ACTIVE',NOW())`, [legacyPasswordId, legacyPasswordEmail, legacyPasswordHash]);
    await db.query(`INSERT INTO "user_roles" ("userId",role) VALUES ($1,'MEMBER')`, [legacyPasswordId]);
    await db.query(`INSERT INTO "profiles" (id,"profileCode","createdByUserId","updatedAt") VALUES ($1,$2,$3,NOW())`, [legacyPasswordProfileId, `WV-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`, legacyPasswordId]);
    const legacyPasswordSessionId = randomUUID();
    await db.query(`INSERT INTO "sessions" (id,"userId","secretHash",method,"idleExpiresAt","absoluteExpiresAt") VALUES ($1,$2,$3,'PASSWORD_PILOT',NOW()+INTERVAL '1 day',NOW()+INTERVAL '7 days')`, [legacyPasswordSessionId, legacyPasswordId, randomBytes(32).toString('hex')]);
    await db.query(await readFile(memberAuthMigration, 'utf8'));
    for (const file of files.slice(files.indexOf(memberAuthMigration) + 1)) {
      const sql = await readFile(file, 'utf8');
      if (file.pathname.includes('member_review_notifications')) {
        const before = await db.query('SELECT id FROM users ORDER BY id');
        assert.ok(before.rowCount > 0);
        await db.query('BEGIN');
        try {
          await db.query(sql);
          assert.deepEqual((await db.query('SELECT id FROM users ORDER BY id')).rows, before.rows);
          assert.equal((await db.query('SELECT count(*)::int FROM notifications')).rows[0].count, 0);
        } finally {
          await db.query('ROLLBACK');
        }
        assert.equal((await db.query("SELECT to_regclass('notifications') AS projection")).rows[0].projection, null);
      }
      await db.query(sql);
    }

    await t.test('pending mail survives key rotation and fails closed on premature retirement', async () => {
      const keys = { 1: randomBytes(32).toString('base64') };
      let current = 1;
      const cipher = new OutboxPayloadCipher({ get: name => name === 'EMAIL_OUTBOX_ENCRYPTION_KEYS'
        ? JSON.stringify(keys) : String(current) });
      const sent = [];
      const service = new EmailDeliveryService(prisma, cipher, { send: async message => {
        sent.push(message);
        return { providerMessageId: randomUUID() };
      } });
      const payload = { to: email(), subject: 'Synthetic', text: 'Synthetic code 031824' };
      async function queue() {
        const { version, ciphertext } = cipher.encrypt(payload);
        return prisma.emailDelivery.create({ data: {
          idempotencyKey: randomUUID(), encryptedPayload: ciphertext, payloadKeyVersion: version,
        } });
      }
      const first = await queue();
      const missing = await queue();
      keys[2] = randomBytes(32).toString('base64');
      current = 2;
      const second = await queue();
      assert.deepEqual([first.payloadKeyVersion, second.payloadKeyVersion], [1, 2]);
      await service.sendQueuedDelivery(first.id);
      delete keys[1];
      await service.sendQueuedDelivery(second.id);
      await service.sendQueuedDelivery(missing.id);
      assert.deepEqual(sent.map(m => m.idempotencyKey), [first.idempotencyKey, second.idempotencyKey]);
      assert.ok(sent.every(m => m.text === payload.text && m.to === payload.to));
      const failed = await prisma.emailDelivery.findUniqueOrThrow({ where: { id: missing.id } });
      assert.equal(failed.status, 'FAILED');
      assert.equal(failed.lastErrorCategory, 'outbox_payload_unavailable');
      const report = JSON.stringify(await service.statusSnapshot());
      for (const value of [payload.to, '031824', keys[2], first.idempotencyKey]) assert.ok(!report.includes(value));
      await prisma.emailDelivery.deleteMany({ where: { id: { in: [first.id, second.id, missing.id] } } });
    });

    await t.test('stale lease after acceptance replays one provider operation across concurrent sweeps', async () => {
      const delivery = await prisma.emailDelivery.create({ data: {
        idempotencyKey: randomUUID(), status: 'SENDING', attemptCount: 1,
        updatedAt: new Date(Date.now() - 120_000), encryptedPayload: Buffer.from('fixture'), payloadKeyVersion: 1,
      } });
      const payload = { to: email(), text: 'Synthetic code 031824', subject: 'Recovery' };
      const accepted = new Map([[delivery.idempotencyKey, randomUUID()]]);
      let calls = 0;
      const service = new EmailDeliveryService(prisma, { decrypt: () => payload }, {
        send: async input => {
          calls++;
          if (input.text !== payload.text || !accepted.has(input.idempotencyKey)) throw new Error('changed retry');
          return { providerMessageId: accepted.get(input.idempotencyKey) };
        },
      });
      await Promise.all([service.sweepDue(), service.sweepDue()]);
      const row = await prisma.emailDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
      assert.equal(row.status, 'ACCEPTED');
      assert.equal(row.providerMessageId, accepted.get(delivery.idempotencyKey));
      assert.equal(row.attemptCount, 2);
      assert.equal(calls, 1);
      await prisma.emailDelivery.delete({ where: { id: delivery.id } });
    });

    const port = await availablePort();
    const sharedOtpSecret = randomBytes(32).toString('hex');
    const sweepSecret = randomBytes(32).toString('base64url');
    const webhookSecret = `whsec_${randomBytes(32).toString('base64')}`;
    // Optionally run the issuing process from a separately built release.
    const entry = 'dist/apps/api/src/main.js';
    const issuer = process.env.ROLLBACK_TEST_ISSUER_MAIN || entry;
    const startApi = (port, paused = false) => spawn(process.execPath, [paused ? entry : issuer], {
      env: {
        ...process.env,
        AUTH_ROLLBACK_MODE: String(paused),
        NODE_ENV: 'development',
        DATABASE_URL: database.href,
        PORT: String(port),
        TRUST_PROXY_HOPS: '0',
        EMAIL_OUTBOX_SWEEP_SECRET: sweepSecret,
        RESEND_WEBHOOK_SECRET: webhookSecret,
        WEB_ORIGIN: webOrigin,
        LOCAL_DEV_OTP_ENABLED: 'true',
        OTP_RESEND_COOLDOWN_SECONDS: '1',
        LOCAL_PASSWORD_AUTH_ENABLED: 'true',
        ADMIN_PILOT_ENABLED: 'true',
        PASSWORD_PILOT_RATE_LIMIT_SECRET: randomBytes(32).toString('hex'),
        PASSWORD_PILOT_REGISTER_PER_IDENTIFIER: '5',
        PASSWORD_PILOT_REGISTER_PER_IP: '20',
        PASSWORD_PILOT_LOGIN_PER_IDENTIFIER: '10',
        PASSWORD_PILOT_LOGIN_PER_IP: '50',
        PASSWORD_AUTH_REGISTER_PER_IDENTIFIER: '1000',
        PASSWORD_AUTH_REGISTER_PER_IP: '1000',
        PASSWORD_AUTH_LOGIN_PER_IDENTIFIER: '1000',
        PASSWORD_AUTH_LOGIN_PER_IP: '1000',
        OTP_HMAC_SECRET: sharedOtpSecret,
        RESEND_API_KEY: '',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child = startApi(port);
    const base = `http://127.0.0.1:${port}/api/v1`;
    const readApiLogs = await waitForApi(base, child);

    async function call(path, { server = base, method = 'GET', body, cookies = '', origin = webOrigin, csrf, host, extraHeaders = {} } = {}) {
      const headers = { Origin: origin };
      Object.assign(headers, extraHeaders);
      if (host) headers.Host = host;
      if (body) headers['Content-Type'] = 'application/json';
      if (cookies) headers.Cookie = cookies;
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const response = await fetch(server + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(5_000) });
      return {
        status: response.status, headers: response.headers,
        data: response.status === 204 ? null : await response.json(),
        cookies: Object.fromEntries(response.headers.getSetCookie().map((value) => value.split(';')[0].split('='))),
      };
    }

    const post = (path, body) => call(path, { method: 'POST', body });
    await t.test('internal outbox sweep requires a constant-time scheduler bearer secret', async () => {
      assert.equal((await call('/internal/email-outbox/sweep', { method: 'POST' })).status, 403);
      assert.equal((await call('/internal/email-outbox/sweep', { method: 'POST', extraHeaders: { Authorization: 'Bearer wrong' } })).status, 403);
      const allowed = await call('/internal/email-outbox/sweep', {
        method: 'POST', extraHeaders: { Authorization: `Bearer ${sweepSecret}` },
      });
      assert.equal(allowed.status, 201);
      assert.equal(typeof allowed.data.queued, 'number');
      assert.equal(typeof allowed.data.statusCounts, 'object');
      assert.ok(allowed.data.heartbeat.lastCompletedAt);
      assert.equal((await call('/internal/email-outbox/status')).status, 403);
      const status = await call('/internal/email-outbox/status', {
        extraHeaders: { Authorization: `Bearer ${sweepSecret}` },
      });
      assert.equal(status.status, 200);
      assert.ok(status.headers.get('cache-control').includes('no-store'));
    });
    await t.test('signed raw-body Resend webhook updates delivery only, deduplicates and resists reordering', async () => {
      const providerMessageId = `resend-${randomUUID()}`;
      const delivery = await prisma.emailDelivery.create({
        data: { idempotencyKey: randomUUID(), providerMessageId, status: 'ACCEPTED', acceptedAt: new Date() },
      });
      const usersBefore = await prisma.user.count();
      const sessionsBefore = await prisma.session.count();
      const send = async (type, eventId) => {
        const body = JSON.stringify({ type, data: { email_id: providerMessageId } });
        const timestamp = String(Math.floor(Date.now() / 1_000));
        const key = Buffer.from(webhookSecret.slice('whsec_'.length), 'base64');
        const signature = createHmac('sha256', key).update(`${eventId}.${timestamp}.${body}`).digest('base64');
        return fetch(`${base}/webhooks/resend`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'svix-id': eventId,
            'svix-timestamp': timestamp,
            'svix-signature': `v1,${signature}`,
          },
          body,
        });
      };
      const invalidBody = JSON.stringify({ type: 'email.delivered', data: { email_id: providerMessageId } });
      const invalid = await fetch(`${base}/webhooks/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'svix-id': 'evt-invalid', 'svix-timestamp': String(Math.floor(Date.now() / 1_000)), 'svix-signature': 'v1,invalid' },
        body: invalidBody,
      });
      assert.equal(invalid.status, 400);
      // Force the delivery update to fail after event insertion, in this disposable DB only.
      await db.query(`ALTER TABLE email_deliveries ADD CONSTRAINT fixture_reject_delivery
        CHECK (status <> 'DELIVERED') NOT VALID`);
      try {
        assert.equal((await send('email.delivered', 'evt-live-delivered')).status, 500);
        assert.equal(await prisma.emailWebhookEvent.count({ where: { providerEventId: 'evt-live-delivered' } }), 0);
        assert.equal((await prisma.emailDelivery.findUniqueOrThrow({ where: { id: delivery.id } })).status, 'ACCEPTED');
      } finally {
        await db.query('ALTER TABLE email_deliveries DROP CONSTRAINT fixture_reject_delivery');
      }
      assert.equal((await send('email.delivered', 'evt-live-delivered')).status, 201);
      assert.equal((await prisma.emailDelivery.findUniqueOrThrow({ where: { id: delivery.id } })).status, 'DELIVERED');
      const duplicate = await send('email.delivered', 'evt-live-delivered');
      assert.equal((await duplicate.json()).duplicate, true);
      assert.equal((await send('email.sent', 'evt-live-late-sent')).status, 201);
      assert.equal((await prisma.emailDelivery.findUniqueOrThrow({ where: { id: delivery.id } })).status, 'DELIVERED');
      assert.equal(await prisma.user.count(), usersBefore);
      assert.equal(await prisma.session.count(), sessionsBefore);
      assert.equal(await prisma.emailWebhookEvent.count({ where: { deliveryId: delivery.id } }), 2);
      await prisma.emailWebhookEvent.deleteMany({ where: { deliveryId: delivery.id } });
      await prisma.emailDelivery.delete({ where: { id: delivery.id } });
    });
    const signup = (contact, fields = profile, pass = password) => post('/auth/register', { ...contact, password: pass, signupProfile: fields });
    let emailContact;
    let emailCookie;
    let profileId;

    await t.test('pilot boundary, supported identifiers, hashes and private drafts', async () => {
      const preservedLegacy = await prisma.user.findUniqueOrThrow({ where: { id: legacyPasswordId }, include: { profilesCreated: true, sessions: true, roles: true } });
      assert.equal(preservedLegacy.email, legacyPasswordEmail);
      assert.equal(preservedLegacy.passwordHash, legacyPasswordHash);
      assert.deepEqual(preservedLegacy.roles.map(({ role }) => role), ['MEMBER']);
      assert.equal(preservedLegacy.profilesCreated[0].id, legacyPasswordProfileId);
      assert.equal(preservedLegacy.sessions[0].id, legacyPasswordSessionId);
      assert.equal(preservedLegacy.sessions[0].method, 'PASSWORD_PILOT');
      assert.deepEqual((await call('/auth/password-pilot')).data.data, {
        enabled: true, minPasswordLength: 5, maxPasswordLength: 128,
      });
      assert.equal((await call('/auth/password-pilot', { origin: 'http://localhost:5173' })).status, 404);
      emailContact = email();
      const viaEmail = await signup({ email: ` ${emailContact.toUpperCase()} ` });
      if (viaEmail.status !== 201) await sleep(100);
      assert.equal(viaEmail.status, 201, readApiLogs());
      assert.deepEqual(viaEmail.data.data, { authenticated: true });
      assert.ok(viaEmail.headers.getSetCookie().some((cookie) => cookie.startsWith('wivah_session=') && cookie.includes('HttpOnly')));
      emailCookie = `wivah_session=${viaEmail.cookies.wivah_session}`;
      const viaMobile = await signup({ mobileNumber: '90000 00123' });
      assert.equal(viaMobile.status, 201);
      const mobileLogin = await post('/auth/login', { mobileNumber: '+91 90000 00123', password });
      assert.equal(mobileLogin.status, 200);
      assert.equal((await post('/auth/member/login', { mobileNumber: '+91 90000 00123', password })).status, 200, 'legacy mobile/password member access remains available');
      assert.equal((await post('/auth/member/login', { email: emailContact, mobileNumber: '+91 90000 00123', password })).status, 400, 'login rejects combined identifiers');
      const storedEmail = await prisma.user.findUniqueOrThrow({ where: { email: emailContact } });
      const storedMobile = await prisma.user.findUniqueOrThrow({ where: { mobileNumber: '+919000000123' } });
      assert.equal(storedEmail.emailVerifiedAt, null);
      assert.equal(storedMobile.email, null);
      assert.equal(storedMobile.mobileVerifiedAt, null);
      assert.match(storedEmail.passwordHash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
      assert.notEqual(storedEmail.passwordHash, storedMobile.passwordHash);
      assert.equal(await prisma.otpChallenge.count(), 0);
      assert.equal(await prisma.emailDelivery.count(), 0);
      assert.equal((await post('/auth/member/login', { email: legacyPasswordEmail, password: 'A historical pilot password' })).status, 200, 'existing email/password hash remains usable');

      const firstLoad = await call('/profiles/me', { cookies: emailCookie });
      assert.equal(firstLoad.data.meta.passwordPilot, true);
      const draft = firstLoad.data.data[0];
      profileId = draft.id;
      assert.equal(draft.visibility, 'PRIVATE');
      for (const [field, value] of Object.entries(profile)) assert.equal(draft.revision[field], value);
      assert.equal(draft.completion.requiredFields, 6);
      assert.equal(draft.completion.completeRequiredFields, 3);
      assert.equal(draft.revision.heightCm, null);
      assert.equal(draft.revision.preferredHeightMinCm, null);
      assert.equal(draft.revision.preferredHeightMaxCm, null);
      const ownerPreview = await call(`/profiles/${profileId}/preview`, { cookies: emailCookie });
      assert.equal(ownerPreview.status, 200);
      assert.equal(ownerPreview.headers.get('Cache-Control'), 'private, no-store');
      assert.equal(ownerPreview.data.data.privateDraft, true);
      assert.equal(ownerPreview.data.data.displayName, profile.displayName);
      for (const key of ['email', 'mobileNumber', 'dateOfBirth', 'heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm']) {
        assert.equal(key in ownerPreview.data.data, false, `preview excludes ${key}`);
      }
      assert.equal((await call(`/profiles/${profileId}/preview`)).status, 401, 'guest cannot access owner preview');
      assert.equal(firstLoad.data.meta.primaryProfileId, profileId);
      assert.equal((await call(`/profiles/${profileId}/public`)).status, 404);
      const other = `wivah_session=${viaMobile.cookies.wivah_session}`;
      assert.equal((await call(`/profiles/${profileId}/preview`, { cookies: other })).status, 404, 'another member cannot access owner preview');
      const proof = await call('/auth/csrf', { cookies: other });
      assert.equal((await call(`/profiles/${profileId}/draft`, {
        method: 'PATCH', body: { displayName: 'Other account' }, cookies: `${other}; wivah_csrf=${proof.cookies.wivah_csrf}`, csrf: proof.data.data.csrfToken,
      })).status, 404);
    });

    await t.test('input rejection, concurrent duplicates and legacy account continuity', async () => {
      const blocked = dictionary['passwords-common'].find((value) => Array.from(value).length >= 5 && Array.from(value).length <= 128);
      assert.ok(blocked);
      for (const value of ['Ab9!', 'x'.repeat(129), blocked]) {
        const contact = email();
        assert.equal((await signup({ email: contact }, profile, value)).status, 400);
        assert.equal(await prisma.user.count({ where: { email: contact } }), 0);
      }
      const minimumContact = email();
      const minimumPassword = 'Qv7~!';
      assert.equal((await signup({ email: minimumContact }, profile, minimumPassword)).status, 201);
      assert.equal((await post('/auth/login', { email: minimumContact, password: minimumPassword })).status, 200);
      assert.equal((await signup({})).status, 400);
      assert.equal((await signup({ email: email(), mobileNumber: '9000000124' })).status, 400);
      assert.equal((await signup({ mobileNumber: '+1 202 555 0123' })).status, 400);
      assert.equal((await signup({ email: email() }, { ...profile, dateOfBirth: '2020-01-01' })).status, 400);
      const duplicate = email();
      const results = await Promise.all([signup({ email: duplicate }), signup({ email: duplicate.toUpperCase() })]);
      assert.deepEqual(results.map(({ status }) => status).sort(), [201, 400]);
      assert.equal(await prisma.profile.count({ where: { createdBy: { email: duplicate } } }), 1);
      const legacy = await signup({ email: legacyEmail.toUpperCase() });
      assert.equal(legacy.status, 400);
      assert.equal(legacy.data.message, results.find(({ status }) => status === 400).data.message);
      const saved = await prisma.user.findUniqueOrThrow({ where: { id: legacyId }, include: { profilesCreated: true } });
      assert.ok(saved.emailVerifiedAt);
      assert.equal(saved.passwordHash, null);
      assert.equal(saved.profilesCreated[0].id, legacyProfileId);
      assert.equal((await prisma.session.findUniqueOrThrow({ where: { id: legacySessionId } })).method, 'EMAIL_OTP');
      const otp = { email: legacyEmail, purpose: 'LOGIN' };
      assert.equal((await post('/auth/otp/request', otp)).status, 403);
      const previous = await post('/auth/otp/verify', { ...otp, code: '000000' });
      assert.equal(previous.status, 400);
      assert.equal(previous.cookies.wivah_session, undefined);
      const savedAgain = await prisma.user.findUniqueOrThrow({ where: { id: legacyId }, include: { profilesCreated: true } });
      assert.equal(savedAgain.profilesCreated[0].id, legacyProfileId);
      assert.equal(savedAgain.passwordHash, null);
    });

    await t.test('verified registration creates the account only after one-time proof completion', async () => {
      const verifiedEmail = email();
      assert.equal((await call('/auth/otp/request', { method: 'POST', body: { email: verifiedEmail, purpose: 'REGISTRATION' }, origin: 'http://localhost:5173' })).status, 403);
      const requested = await post('/auth/otp/request', { email: verifiedEmail, purpose: 'REGISTRATION' });
      assert.equal(requested.status, 202);
      for (const secret of ['000000', sweepSecret, webhookSecret]) {
        // The loopback-only fixed-code fixture deliberately includes meta.localCode.
        assert.ok(!JSON.stringify(requested.data.data).includes(secret));
        if (secret !== '000000') assert.ok(!JSON.stringify(requested.data).includes(secret));
        assert.ok(!readApiLogs().includes(secret));
      }
      const verified = await post('/auth/otp/verify', { email: verifiedEmail, purpose: 'REGISTRATION', code: '000000' });
      assert.equal(verified.status, 200);
      assert.equal(verified.data.data.authenticated, false);
      assert.ok(verified.cookies.wivah_auth_proof);
      assert.equal(await prisma.user.findUnique({ where: { email: verifiedEmail } }), null);

      const details = { email: verifiedEmail, password: 'correct horse battery staple', signupProfile: profile };
      const registered = await post('/auth/member/register', details);
      assert.equal(registered.status, 401, 'proof must be supplied in its HttpOnly cookie');
      const signupProofCookie = `wivah_auth_proof=${verified.cookies.wivah_auth_proof}`;
      assert.equal((await call('/auth/member/recover', { method: 'POST', body: { password: details.password }, cookies: signupProofCookie })).status, 401, 'signup proof cannot authorize recovery');
      assert.equal((await call('/auth/member/register', { method: 'POST', body: { ...details, email: email() }, cookies: signupProofCookie })).status, 401, 'proof is bound to its verified address');
      const claims = await Promise.all([
        call('/auth/member/register', { method: 'POST', body: details, cookies: signupProofCookie }),
        call('/auth/member/register', { method: 'POST', body: details, cookies: signupProofCookie }),
      ]);
      assert.equal(claims.filter(({ status }) => status === 201).length, 1, 'parallel proof claims create one account/session');
      assert.equal(claims.filter(({ status }) => status === 401).length, 1);
      const complete = claims.find(({ status }) => status === 201);
      const member = await prisma.user.findUniqueOrThrow({ where: { email: verifiedEmail }, include: { profilesCreated: true, sessions: true } });
      assert.ok(member.emailVerifiedAt);
      assert.equal(member.profilesCreated.length, 1);
      assert.equal(member.sessions.length, 1);
      assert.equal(member.sessions[0].method, 'PASSWORD');
      assert.equal(complete.cookies.wivah_session?.length > 20, true);
      assert.equal(complete.cookies.wivah_auth_proof, '');
      // Same expanded schema, independent process with the rollback write fence enabled.
      const rollbackPort = await availablePort();
      rollback = startApi(rollbackPort, true);
      const fallback = `http://127.0.0.1:${rollbackPort}/api/v1`;
      await waitForApi(fallback, rollback);
      const sessionStatus = async (server, token) =>
        (await call('/auth/session', { server, cookies: `wivah_session=${token}` })).status;
      const loginAt = (server, password) => call('/auth/member/login', {
        server, method: 'POST', body: { email: verifiedEmail, password },
      });
      const rollbackLogin = await loginAt(fallback, details.password);
      assert.equal(rollbackLogin.status, 200);
      const oldTokens = [complete.cookies.wivah_session, rollbackLogin.cookies.wivah_session];
      for (const server of [base, fallback]) {
        for (const token of [legacyToken, ...oldTokens]) assert.equal(await sessionStatus(server, token), 200);
      }
      assert.equal((await call('/auth/otp/request', {
        server: fallback, method: 'POST', body: { email: verifiedEmail, purpose: 'RECOVERY' },
      })).status, 503);
      assert.equal((await call('/auth/member/register', { server: fallback, method: 'POST', body: details })).status, 503);
      assert.equal((await call('/auth/register', { server: fallback, method: 'POST', body: details })).status, 503);
      await sleep(1_100);
      const unknownRecoveryRequest = await post('/auth/otp/request', { email: email(), purpose: 'RECOVERY' });
      const recoveryRequest = await post('/auth/otp/request', { email: verifiedEmail, purpose: 'RECOVERY' });
      assert.equal(recoveryRequest.status, 202);
      assert.deepEqual(recoveryRequest.data, unknownRecoveryRequest.data, 'recovery requests do not reveal account eligibility');
      const recoveryVerified = await post('/auth/otp/verify', { email: verifiedEmail, purpose: 'RECOVERY', code: '000000' });
      assert.equal(recoveryVerified.status, 200, JSON.stringify(recoveryVerified.data));
      assert.equal(recoveryVerified.cookies.wivah_session, undefined);
      assert.equal((await call('/auth/member/recover', {
        server: fallback, method: 'POST', body: { password: 'new correct horse battery staple' },
        cookies: `wivah_auth_proof=${recoveryVerified.cookies.wivah_auth_proof}`,
      })).status, 503);
      const resetAttempts = await Promise.all([
        call('/auth/member/recover', { method: 'POST', body: { password: 'new correct horse battery staple' }, cookies: `wivah_auth_proof=${recoveryVerified.cookies.wivah_auth_proof}` }),
        call('/auth/member/recover', { method: 'POST', body: { password: 'new correct horse battery staple' }, cookies: `wivah_auth_proof=${recoveryVerified.cookies.wivah_auth_proof}` }),
      ]);
      assert.equal(resetAttempts.filter(({ status }) => status === 200).length, 1, 'parallel reset proof claims allow one password replacement');
      assert.equal(resetAttempts.filter(({ status }) => status === 401).length, 1);
      assert.equal((await call('/auth/session', { cookies: `wivah_session=${complete.cookies.wivah_session}` })).status, 401);
      assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: member.id } })).credentialVersion, 1);
      assert.equal(await prisma.session.count({ where: { userId: member.id, status: 'REVOKED', revokedAt: { not: null } } }), 2);
      for (const server of [fallback, base]) {
        for (const token of oldTokens) assert.equal(await sessionStatus(server, token), 401);
        assert.equal(await sessionStatus(server, legacyToken), 200);
        assert.equal((await loginAt(server, details.password)).status, 401);
      }
      // Simulate a late insert after the reset transaction revoked every visible session.
      const staleToken = randomBytes(32).toString('base64url');
      const stale = await prisma.session.create({ data: {
        userId: member.id, method: 'PASSWORD', credentialVersion: 0,
        secretHash: createHash('sha256').update(staleToken).digest('hex'),
        idleExpiresAt: new Date(Date.now() + 60_000), absoluteExpiresAt: new Date(Date.now() + 120_000),
      } });
      assert.equal(await sessionStatus(fallback, staleToken), 401);
      assert.equal((await prisma.session.findUniqueOrThrow({ where: { id: stale.id } })).status, 'REVOKED');
      const notice = await prisma.emailDelivery.findFirst({ where: { challengeId: null }, orderBy: { createdAt: 'desc' } });
      assert.equal(notice?.status, 'FAILED', 'the post-commit dispatch records the unavailable local Resend configuration');
      assert.equal(notice?.lastErrorCategory, 'configuration_missing');
      assert.ok(notice?.encryptedPayload?.length);
      assert.equal((await call('/auth/member/recover', { method: 'POST', body: { password: 'another correct horse battery staple' }, cookies: `wivah_auth_proof=${recoveryVerified.cookies.wivah_auth_proof}` })).status, 401);
      const login = await post('/auth/member/login', { email: verifiedEmail, password: 'new correct horse battery staple' });
      assert.equal(login.status, 200);
      const memberSession = `wivah_session=${login.cookies.wivah_session}`;
      const newSessionRecord = await prisma.session.findUniqueOrThrow({ where: { secretHash: createHash('sha256').update(login.cookies.wivah_session).digest('hex') } });
      assert.equal(await sessionStatus(fallback, login.cookies.wivah_session), 200);
      const restoredLogin = await loginAt(fallback, 'new correct horse battery staple');
      assert.equal(restoredLogin.status, 200);
      assert.equal(await sessionStatus(base, restoredLogin.cookies.wivah_session), 200);
      assert.equal(newSessionRecord.credentialVersion, 1, 'new session snapshots the current credential version');
      assert.equal((await call('/auth/session', { cookies: memberSession })).status, 200);

      const csrf = await call('/auth/csrf', { cookies: memberSession });
      const authorized = { cookies: `${memberSession}; wivah_csrf=${csrf.cookies.wivah_csrf}`, csrf: csrf.data.data.csrfToken };
      assert.equal((await call('/auth/member/email/request', { method: 'POST', body: { email: email(), currentPassword: 'wrong current password' }, cookies: authorized.cookies, csrf: authorized.csrf })).status, 401);
      const newEmail = email();
      assert.equal((await call('/auth/member/email/request', { method: 'POST', body: { email: newEmail, currentPassword: 'new correct horse battery staple' }, ...authorized })).status, 202);
      const emailVerified = await post('/auth/otp/verify', { email: newEmail, purpose: 'EMAIL_CHANGE', code: '000000' });
      assert.equal(emailVerified.status, 200);
      assert.equal((await call('/auth/member/email/confirm', { method: 'POST', ...authorized, cookies: `${authorized.cookies}; wivah_auth_proof=${emailVerified.cookies.wivah_auth_proof}` })).status, 200);
      assert.ok((await prisma.user.findUniqueOrThrow({ where: { id: member.id } })).emailVerifiedAt);
      assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: member.id } })).email, newEmail);
    });

    await t.test('verified legacy OTP-only member can enroll without account replacement', async () => {
      await post('/auth/otp/request', { email: legacyEmail, purpose: 'ENROLLMENT' });
      const verified = await post('/auth/otp/verify', { email: legacyEmail, purpose: 'ENROLLMENT', code: '000000' });
      assert.equal(verified.status, 200);
      assert.equal(verified.cookies.wivah_session, undefined);
      const enrolled = await call('/auth/member/enroll', {
        method: 'POST', body: { password: 'legacy member passphrase' },
        cookies: `wivah_auth_proof=${verified.cookies.wivah_auth_proof}`,
      });
      assert.equal(enrolled.status, 200);
      const account = await prisma.user.findUniqueOrThrow({ where: { id: legacyId }, include: { profilesCreated: true, roles: true } });
      assert.equal(account.email, legacyEmail);
      assert.equal(account.profilesCreated[0].id, legacyProfileId);
      assert.deepEqual(account.roles.map(({ role }) => role), ['MEMBER']);
      assert.ok(account.passwordHash);
      assert.equal((await post('/auth/member/login', { email: legacyEmail, password: 'legacy member passphrase' })).status, 200);
    });

    await t.test('approved password policy counts NFC-normalized Unicode code points', async () => {
      const signup = async (pass) => {
        const address = email();
        await post('/auth/otp/request', { email: address, purpose: 'REGISTRATION' });
        const verified = await post('/auth/otp/verify', { email: address, purpose: 'REGISTRATION', code: '000000' });
        return call('/auth/member/register', {
          method: 'POST', body: { email: address, password: pass, signupProfile: profile },
          cookies: `wivah_auth_proof=${verified.cookies.wivah_auth_proof}`,
        });
      };
      assert.equal((await signup('x'.repeat(9))).status, 400);
      assert.equal((await signup('x'.repeat(129))).status, 400);
      assert.equal((await signup('lowercase only')).status, 201, 'lowercase-only passphrases need no character-class mix');
      const normalizedMinimum = `abcdefghi${'e\u0301'}`;
      assert.equal(Array.from(normalizedMinimum.normalize('NFC')).length, 10);
      assert.equal((await signup(normalizedMinimum)).status, 201, 'NFC-normalized ten-code-point lowercase password is accepted');
      const maximum = `${'a'.repeat(126)}🧡🧡`;
      assert.equal(Array.from(maximum).length, 128);
      assert.equal((await signup(maximum)).status, 201);
    });

    await t.test('cross-challenge verification budgets survive code replacement', async () => {
      const target = email();
      await post('/auth/otp/request', { email: target, purpose: 'REGISTRATION' });
      for (let index = 0; index < 10; index += 1) {
        assert.equal((await post('/auth/otp/verify', { email: target, purpose: 'REGISTRATION', code: '999999' })).status, 400);
      }
      await sleep(1_100);
      await post('/auth/otp/resend', { email: target, purpose: 'REGISTRATION' });
      assert.equal((await post('/auth/otp/verify', { email: target, purpose: 'REGISTRATION', code: '000000' })).status, 400, 'resending does not reset the email failure budget');
      assert.equal(await prisma.otpVerificationFailure.count(), 10);
    });

    await t.test('concurrent cross-challenge failures share the IP budget and ignore forwarded spoofing locally', async () => {
      await prisma.otpVerificationFailure.deleteMany();
      const peerPort = await availablePort();
      peer = startApi(peerPort);
      const peerBase = `http://127.0.0.1:${peerPort}/api/v1`;
      await waitForApi(peerBase, peer);
      const outcomes = await Promise.all(Array.from({ length: 52 }, (_, index) => call('/auth/otp/verify', {
        method: 'POST',
        server: index % 2 ? peerBase : base,
        body: { email: `ip-window-${index}@example.test`, purpose: 'REGISTRATION', code: '999999' },
        extraHeaders: { 'X-Forwarded-For': `203.0.113.${index + 1}` },
      })));
      assert.ok(outcomes.every(({ status }) => status === 400));
      const failures = await prisma.otpVerificationFailure.findMany();
      assert.equal(failures.length, 50, 'parallel requests cannot overspend the shared IP budget');
      assert.equal(new Set(failures.map(({ ipKey }) => ipKey)).size, 1, 'untrusted forwarded headers do not create attacker-selected client keys');
      const probe = { method: 'POST', body: { email: email(), purpose: 'REGISTRATION', code: '999999' } };
      const blocked = await call('/auth/otp/verify', { ...probe, server: peerBase });
      assert.equal(await prisma.otpVerificationFailure.count(), 50);
      await prisma.otpVerificationFailure.updateMany({ data: { attemptedAt: new Date(Date.now() - 16 * 60_000) } });
      const recovered = await call('/auth/otp/verify', probe);
      assert.equal(recovered.status, 400);
      assert.deepEqual(recovered.data, blocked.data);
      assert.equal(await prisma.otpVerificationFailure.count(), 51);
      await prisma.otpVerificationFailure.deleteMany();
    });

    await t.test('one live OTP challenge produces at most one proof', async () => {
      const address = email();
      await post('/auth/otp/request', { email: address, purpose: 'REGISTRATION' });
      const outcomes = await Promise.all([
        post('/auth/otp/verify', { email: address, purpose: 'REGISTRATION', code: '000000' }),
        post('/auth/otp/verify', { email: address, purpose: 'REGISTRATION', code: '000000' }),
      ]);
      assert.equal(outcomes.filter(({ status }) => status === 200).length, 1);
      assert.equal(outcomes.filter(({ status }) => status === 400).length, 1);
      assert.equal(await prisma.authenticationProof.count({ where: { email: address, purpose: 'SIGNUP' } }), 1);
    });

    await t.test('expired OTP and signup proof cannot create an account', async () => {
      const expiredCodeEmail = email();
      await post('/auth/otp/request', { email: expiredCodeEmail, purpose: 'REGISTRATION' });
      await prisma.otpChallenge.updateMany({ where: { email: expiredCodeEmail }, data: { expiresAt: new Date(Date.now() - 1_000) } });
      assert.equal((await post('/auth/otp/verify', { email: expiredCodeEmail, purpose: 'REGISTRATION', code: '000000' })).status, 400);

      const expiredProofEmail = email();
      await post('/auth/otp/request', { email: expiredProofEmail, purpose: 'REGISTRATION' });
      const proofResponse = await post('/auth/otp/verify', { email: expiredProofEmail, purpose: 'REGISTRATION', code: '000000' });
      assert.equal(proofResponse.status, 200);
      const verifierHash = createHash('sha256').update(proofResponse.cookies.wivah_auth_proof).digest('hex');
      await prisma.authenticationProof.update({ where: { verifierHash }, data: { expiresAt: new Date(Date.now() - 1_000) } });
      const rejected = await call('/auth/member/register', {
        method: 'POST', body: { email: expiredProofEmail, password: 'correct horse battery staple', signupProfile: profile },
        cookies: `wivah_auth_proof=${proofResponse.cookies.wivah_auth_proof}`,
      });
      assert.equal(rejected.status, 401);
      assert.equal(await prisma.user.findUnique({ where: { email: expiredProofEmail } }), null);
    });

    await t.test('verified registration rolls back failed writes and supports optional mobile', async () => {
      const address = email();
      await post('/auth/otp/request', { email: address, purpose: 'REGISTRATION' });
      const verified = await post('/auth/otp/verify', { email: address, purpose: 'REGISTRATION', code: '000000' });
      const proofCookie = `wivah_auth_proof=${verified.cookies.wivah_auth_proof}`;
      const rejectedAge = await call('/auth/member/register', {
        method: 'POST', body: { email: address, password: 'member registration passphrase', signupProfile: { ...profile, dateOfBirth: '2020-01-01' } }, cookies: proofCookie,
      });
      assert.equal(rejectedAge.status, 400);
      assert.equal((await post('/auth/member/register', { mobileNumber: '9000000456', password: 'member registration passphrase', signupProfile: profile })).status, 400, 'mobile cannot substitute for required email');

      await db.query(`CREATE FUNCTION reject_verified_session() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture session failure'; END $$`);
      await db.query('CREATE TRIGGER reject_verified_session BEFORE INSERT ON sessions FOR EACH ROW EXECUTE FUNCTION reject_verified_session()');
      try {
        const failed = await call('/auth/member/register', {
          method: 'POST', body: { email: address, password: 'member registration passphrase', signupProfile: profile }, cookies: proofCookie,
        });
        assert.equal(failed.status, 500);
        assert.equal(await prisma.user.count({ where: { email: address } }), 0);
        const verifierHash = createHash('sha256').update(verified.cookies.wivah_auth_proof).digest('hex');
        assert.equal((await prisma.authenticationProof.findUniqueOrThrow({ where: { verifierHash } })).consumedAt, null);
      } finally {
        await db.query('DROP TRIGGER reject_verified_session ON sessions');
        await db.query('DROP FUNCTION reject_verified_session()');
      }
      const completed = await call('/auth/member/register', {
        method: 'POST', body: { email: address, mobileNumber: '90000 00456', password: 'member registration passphrase', signupProfile: profile }, cookies: proofCookie,
      });
      assert.equal(completed.status, 201);
      const user = await prisma.user.findUniqueOrThrow({ where: { email: address } });
      assert.equal(user.mobileNumber, '+919000000456');
      assert.equal(user.mobileVerifiedAt, null);

      const duplicateAddress = email();
      const tokens = [randomBytes(32).toString('base64url'), randomBytes(32).toString('base64url')];
      for (const token of tokens) await prisma.authenticationProof.create({ data: {
        email: duplicateAddress, purpose: 'SIGNUP', verifierHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 60_000),
      } });
      const duplicateClaims = await Promise.all(tokens.map(token => call('/auth/member/register', {
        method: 'POST', body: { email: duplicateAddress, password: 'member registration passphrase', signupProfile: profile }, cookies: `wivah_auth_proof=${token}`,
      })));
      assert.equal(duplicateClaims.filter(({ status }) => status === 201).length, 1);
      assert.equal(duplicateClaims.filter(({ status }) => status === 400).length, 1, 'unique email race fails generically');
    });

    await t.test('profile submission validates, rejects stale changes and keeps pending private', async () => {
      const csrf = await call('/auth/csrf', { cookies: emailCookie });
      const proof = { cookies: `${emailCookie}; wivah_csrf=${csrf.cookies.wivah_csrf}`, csrf: csrf.data.data.csrfToken };
      const incomplete = await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: (await call('/profiles/me', { cookies: emailCookie })).data.data[0].revision.id, revisionUpdatedAt: (await call('/profiles/me', { cookies: emailCookie })).data.data[0].revision.updatedAt }, ...proof });
      assert.equal(incomplete.status, 409);
      assert.deepEqual(incomplete.data.fields, ['maritalStatus', 'countryCode', 'city']);
      assert.equal((await call('/profiles/me', { cookies: emailCookie })).data.data[0].status, 'DRAFT');

      const underage = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { dateOfBirth: '2020-01-01' }, ...proof });
      assert.equal(underage.status, 400);
      assert.equal((await call('/profiles/me', { cookies: emailCookie })).data.data[0].status, 'DRAFT');

      const filled = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { maritalStatus: 'NEVER_MARRIED', countryCode: 'IN', city: 'Bengaluru', heightCm: 171, preferredHeightMinCm: 160, preferredHeightMaxCm: 188 }, ...proof });
      assert.equal(filled.status, 200);
      assert.equal(filled.headers.get('Cache-Control'), 'private, no-store');
      assert.equal(filled.data.data.revision.heightCm, 171);
      assert.equal(filled.data.data.revision.preferredHeightMinCm, 160);
      assert.equal(filled.data.data.revision.preferredHeightMaxCm, 188);
      assert.equal(filled.data.data.completion.completeRequiredFields, 6, 'optional height does not change six required fields');
      const savedHeightReadBack = (await call('/profiles/me', { cookies: emailCookie })).data.data[0].revision;
      assert.equal(savedHeightReadBack.heightCm, 171, 'personal height is readable after save');
      assert.equal(savedHeightReadBack.preferredHeightMinCm, 160, 'preferred minimum is readable after save');
      assert.equal(savedHeightReadBack.preferredHeightMaxCm, 188, 'preferred maximum is readable after save');
      const invalidHeight = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { heightCm: 0 }, ...proof });
      assert.equal(invalidHeight.status, 400);
      const invalidFraction = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { preferredHeightMinCm: 160.5 }, ...proof });
      assert.equal(invalidFraction.status, 400);
      const invalidOrder = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { preferredHeightMinCm: 200 }, ...proof });
      assert.equal(invalidOrder.status, 400);
      const unchangedAfterRejectedHeight = (await call('/profiles/me', { cookies: emailCookie })).data.data[0].revision;
      assert.equal(unchangedAfterRejectedHeight.heightCm, 171);
      assert.equal(unchangedAfterRejectedHeight.preferredHeightMinCm, 160);
      assert.equal(unchangedAfterRejectedHeight.preferredHeightMaxCm, 188);
      const partialHeightSave = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { profession: 'Software engineer' }, ...proof });
      assert.equal(partialHeightSave.data.data.revision.heightCm, 171, 'omitted personal height is preserved');
      assert.equal(partialHeightSave.data.data.revision.preferredHeightMinCm, 160, 'omitted preference minimum is preserved');
      assert.equal(partialHeightSave.data.data.revision.preferredHeightMaxCm, 188, 'omitted preference maximum is preserved');
      const noProductRange = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { heightCm: 231, preferredHeightMinCm: 231, preferredHeightMaxCm: 240 }, ...proof });
      assert.equal(noProductRange.status, 200, 'no product-specific upper range is enforced');
      assert.equal(noProductRange.data.data.revision.heightCm, 231);
      assert.equal(noProductRange.data.data.revision.preferredHeightMaxCm, 240);
      await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { heightCm: 171, preferredHeightMinCm: 160, preferredHeightMaxCm: 188 }, ...proof });
      const clearedOptionalHeights = await call(`/profiles/${profileId}/draft`, {
        method: 'PATCH',
        body: { heightCm: null, preferredHeightMinCm: null, preferredHeightMaxCm: null },
        ...proof,
      });
      assert.equal(clearedOptionalHeights.status, 200);
      assert.equal(clearedOptionalHeights.data.data.completion.completeRequiredFields, 6);
      assert.equal(clearedOptionalHeights.data.data.revision.heightCm, null);
      assert.equal(clearedOptionalHeights.data.data.revision.preferredHeightMinCm, null);
      assert.equal(clearedOptionalHeights.data.data.revision.preferredHeightMaxCm, null);
      const previewBeforeSubmit = await call(`/profiles/${profileId}/preview`, { cookies: emailCookie });
      assert.equal(previewBeforeSubmit.data.data.privateDraft, true);
      assert.equal(previewBeforeSubmit.data.data.status, 'DRAFT', 'preview does not submit or change status');
      assert.equal((await call('/profiles/me', { cookies: emailCookie })).data.data[0].status, 'DRAFT');
      const staleRevision = filled.data.data.revision;
      await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { profession: 'Software engineer' }, ...proof });
      const stale = await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: staleRevision.id, revisionUpdatedAt: staleRevision.updatedAt }, ...proof });
      assert.equal(stale.status, 409);

      const current = (await call('/profiles/me', { cookies: emailCookie })).data.data[0];
      const submitBody = { revisionId: current.revision.id, revisionUpdatedAt: current.revision.updatedAt };
      const [racingSave, racingSubmit] = await Promise.all([
        call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { profession: 'Racing update' }, ...proof }),
        call(`/profiles/${profileId}/submit`, { method: 'POST', body: submitBody, ...proof }),
      ]);
      assert.ok(([racingSave.status, racingSubmit.status].join(',') === '200,409') || ([racingSave.status, racingSubmit.status].join(',') === '409,201'));
      if (racingSave.status === 200) {
        const latest = (await call('/profiles/me', { cookies: emailCookie })).data.data[0];
        assert.equal((await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: latest.revision.id, revisionUpdatedAt: latest.revision.updatedAt }, ...proof })).status, 201);
      }
      const pending = (await call('/profiles/me', { cookies: emailCookie })).data.data[0];
      assert.equal(pending.status, 'PENDING_APPROVAL');
      assert.equal(pending.revision.status, 'PENDING_APPROVAL');
      assert.ok(pending.submittedAt);
      assert.equal(pending.visibility, 'PRIVATE');
      assert.equal(await prisma.profileRevision.count({ where: { profileId, status: 'PENDING_APPROVAL' } }), 1);
      const signedInAgain = await post('/auth/login', { email: emailContact, password });
      const signedInAgainCookie = `wivah_session=${signedInAgain.cookies.wivah_session}`;
      const readBack = (await call('/profiles/me', { cookies: signedInAgainCookie })).data.data[0];
      assert.equal(readBack.status, 'PENDING_APPROVAL');
      assert.equal(readBack.revision.profession, racingSave.status === 200 ? 'Racing update' : 'Software engineer');
      assert.equal((await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { aboutMe: 'Too late' }, ...proof })).status, 409);
      assert.equal((await call(`/profiles/${profileId}/public`)).status, 404);
      const guestDiscovery = await call('/profiles/search?category=BRIDE');
      const memberDiscovery = await call('/profiles/search?category=BRIDE', { cookies: signedInAgainCookie });
      assert.equal(guestDiscovery.data.data.some(({ id }) => id === profileId), false);
      assert.equal(memberDiscovery.data.data.some(({ id }) => id === profileId), false);
      const mobileLogin = await post('/auth/login', { mobileNumber: '90000 00123', password });
      const mobileSession = `wivah_session=${mobileLogin.cookies.wivah_session}`;
      const mobileCsrf = await call('/auth/csrf', { cookies: mobileSession });
      const mobileProof = { cookies: `${mobileSession}; wivah_csrf=${mobileCsrf.cookies.wivah_csrf}`, csrf: mobileCsrf.data.data.csrfToken };
      assert.equal((await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { aboutMe: 'Not the owner' }, ...mobileProof })).status, 404);
      assert.equal((await call(`/profiles/${profileId}/submit`, { method: 'POST', body: submitBody, ...mobileProof })).status, 404);
      assert.equal((await call('/profiles/me', { cookies: mobileSession })).data.data.some(({ id }) => id === profileId), false);

      const expiredCsrf = await call('/auth/csrf', { cookies: signedInAgainCookie });
      const expiredProof = { cookies: `${signedInAgainCookie}; wivah_csrf=${expiredCsrf.cookies.wivah_csrf}`, csrf: expiredCsrf.data.data.csrfToken };
      await prisma.session.update({ where: { secretHash: createHash('sha256').update(signedInAgain.cookies.wivah_session).digest('hex') }, data: { idleExpiresAt: new Date(Date.now() - 1_000) } });
      assert.equal((await call('/notifications', { cookies: signedInAgainCookie })).status, 401);
      assert.equal((await call(`/profiles/${profileId}/submit`, { method: 'POST', body: submitBody, ...expiredProof })).status, 401);
    });

    await t.test('local admin can review with audit, and approved profiles are member-only', async () => {
      const memberLogin = await post('/auth/login', { email: emailContact, password });
      const memberCookie = `wivah_session=${memberLogin.cookies.wivah_session}`;
      assert.equal((await call('/admin/profiles', { cookies: memberCookie })).status, 401);

      const adminEmail = email();
      const adminPassword = 'Local-only admin test passphrase';
      const adminUser = await prisma.user.create({ data: {
        email: adminEmail,
        passwordHash: await argon2.hash(adminPassword, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 }),
        status: 'ACTIVE',
      } });
      await prisma.userRole.create({ data: { userId: adminUser.id, role: 'ADMIN' } });
      const originalNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try { assert.throws(() => assertLocalAdminPilot({ socket: { remoteAddress: '127.0.0.1' }, hostname: '127.0.0.1' }, { get: () => 'true' }), { status: 403 }, 'admin pilot rejects production mode'); }
      finally { process.env.NODE_ENV = originalNodeEnv; }
      assert.equal((await call('/admin/auth/login', { method: 'POST', origin: 'http://attacker.example.test', body: { email: adminEmail, password: adminPassword } })).status, 403);
      assert.equal((await post('/admin/auth/login', { email: adminEmail, password: `${adminPassword} wrong` })).status, 401);
      const signedIn = await post('/admin/auth/login', { email: adminEmail, password: adminPassword });
      assert.equal(signedIn.status, 200, readApiLogs());
      const adminCookie = `wivah_session=${signedIn.cookies.wivah_session}; wivah_csrf=${signedIn.cookies.wivah_csrf}`;
      assert.equal((await call('/admin/auth/csrf')).status, 401, 'admin CSRF token is protected before sign-in');
      const adminCsrfResponse = await call('/admin/auth/csrf', { cookies: adminCookie });
      assert.equal(adminCsrfResponse.status, 200, 'signed-in admin can retrieve an admin CSRF token');
      const adminCsrf = adminCsrfResponse.data.data.csrfToken;
      await prisma.passwordAuthAttempt.deleteMany({ where: { operation: 'ADMIN_LOGIN' } });
      for (let attempt = 0; attempt < 10; attempt++) assert.equal((await post('/admin/auth/login', { email: adminEmail, password: `${adminPassword} wrong` })).status, 401);
      const throttledAdminLogin = await post('/admin/auth/login', { email: adminEmail, password: adminPassword });
      assert.equal(throttledAdminLogin.status, 429, 'admin login is rate limited');
      assert.ok(Number(throttledAdminLogin.headers.get('Retry-After')) > 0);
      assert.equal((await call('/admin/auth/session', { cookies: adminCookie })).status, 200);
      assert.equal((await call('/auth/session', { cookies: adminCookie })).status, 403, 'admin session cannot become a member session');
      assert.equal((await call('/admin/profiles', { cookies: adminCookie })).status, 200);
      assert.throws(() => assertLocalAdminPilot({ socket: { remoteAddress: '127.0.0.1' }, hostname: 'remote.example.test' }, { get: (key) => key === 'ADMIN_PILOT_ENABLED' ? 'true' : undefined }), { status: 403 }, 'admin routes reject a non-loopback host');
      const selfProfile = await prisma.profile.create({ data: { profileCode: 'WV-ABCD23', createdByUserId: adminUser.id, status: 'PENDING_APPROVAL', revisions: { create: { revisionNumber: 1, status: 'PENDING_APPROVAL', submittedAt: new Date(), displayName: 'Admin owned sample' } } }, include: { revisions: true } });
      assert.equal((await call(`/admin/profiles/${selfProfile.id}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'APPROVED', revisionId: selfProfile.revisions[0].id } })).status, 403, 'admin cannot review their own profile');

      const pending = (await call('/admin/profiles', { cookies: adminCookie })).data.data.find((item) => item.id === profileId);
      assert.equal(pending.status, 'PENDING_APPROVAL');
      const detail = await call(`/admin/profiles/${profileId}`, { cookies: adminCookie });
      assert.equal(detail.status, 200);
      const revision = detail.data.data.revisions[0];
      assert.equal(revision.status, 'PENDING_APPROVAL');
      assert.equal((await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, body: { decision: 'APPROVED', revisionId: revision.id } })).status, 403, 'admin decisions require CSRF');
      const missingReason = await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'CHANGES_REQUESTED', revisionId: revision.id } });
      assert.equal(missingReason.status, 409);
      await db.query(`CREATE FUNCTION reject_admin_decision() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture decision failure'; END $$`);
      await db.query('CREATE TRIGGER reject_admin_decision BEFORE INSERT ON admin_profile_decisions FOR EACH ROW EXECUTE FUNCTION reject_admin_decision()');
      try {
        const failedDecision = await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'APPROVED', revisionId: revision.id } });
        assert.equal(failedDecision.status, 500);
        assert.equal((await prisma.profile.findUniqueOrThrow({ where: { id: profileId } })).status, 'PENDING_APPROVAL', 'decision transaction rolls back profile publication');
        assert.equal((await prisma.profileRevision.findUniqueOrThrow({ where: { id: revision.id } })).status, 'PENDING_APPROVAL', 'decision transaction rolls back revision status');
      } finally {
        await db.query('DROP TRIGGER reject_admin_decision ON admin_profile_decisions');
        await db.query('DROP FUNCTION reject_admin_decision()');
      }

      const history = () => prisma.notification.findMany({ where: { profileId }, orderBy: { occurredAt: 'asc' } });
      assert.deepEqual(await history(), [], 'initial submission and rolled-back review emit nothing');
      const changeRequestReason = 'Please add a little more detail to your profile headline.';
      const firstChangeRequest = await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'CHANGES_REQUESTED', reason: changeRequestReason, revisionId: revision.id } });
      assert.equal(firstChangeRequest.status, 201);
      const changeRequestedOwnerState = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      assert.equal(changeRequestedOwnerState.status, 'CHANGES_REQUESTED');
      assert.equal(changeRequestedOwnerState.latestDecision.reason, changeRequestReason);
      assert.equal(changeRequestedOwnerState.revision.id, revision.id, 'reviewed revision remains the owner-visible current revision until corrections start');
      const foreignMemberLogin = await post('/auth/login', { mobileNumber: '90000 00123', password });
      const foreignMemberCookie = `wivah_session=${foreignMemberLogin.cookies.wivah_session}`;
      assert.equal((await call(`/profiles/${profileId}/review-status`)).status, 401, 'guest cannot read review feedback');
      assert.equal((await call(`/profiles/${profileId}/review-status`, { cookies: adminCookie })).status, 403, 'admin session cannot read member review feedback');
      assert.equal((await call(`/profiles/${profileId}/review-status`, { cookies: foreignMemberCookie })).status, 404, 'another member cannot read review feedback');
      assert.equal((await call('/profiles/search?category=BRIDE&pageSize=20')).data.data.some((item) => item.id === profileId), false, 'change-requested profile stays private to guests');
      assert.equal((await call('/member/profiles/search?category=BRIDE&pageSize=20', { cookies: memberCookie })).data.data.some((item) => item.id === profileId), false, 'change-requested profile stays private to members');

      const ownerCsrfResponse = await call('/auth/csrf', { cookies: memberCookie });
      const ownerProof = { cookies: `${memberCookie}; wivah_csrf=${ownerCsrfResponse.cookies.wivah_csrf}`, csrf: ownerCsrfResponse.data.data.csrfToken };
      const foreignStart = await call(`/profiles/${profileId}/corrections`, { method: 'POST', cookies: `${adminCookie}`, csrf: adminCsrf });
      assert.equal(foreignStart.status, 403, 'admin session cannot start member corrections');
      const foreignMemberCsrf = await call('/auth/csrf', { cookies: foreignMemberCookie });
      assert.equal((await call(`/profiles/${profileId}/corrections`, { method: 'POST', cookies: `${foreignMemberCookie}; wivah_csrf=${foreignMemberCsrf.cookies.wivah_csrf}`, csrf: foreignMemberCsrf.data.data.csrfToken })).status, 404, 'foreign member cannot start corrections');

      const expiredOwnerLogin = await post('/auth/login', { email: emailContact, password });
      const expiredOwnerToken = expiredOwnerLogin.cookies.wivah_session;
      const expiredOwnerCsrf = await call('/auth/csrf', { cookies: `wivah_session=${expiredOwnerToken}` });
      await prisma.session.update({ where: { secretHash: createHash('sha256').update(expiredOwnerToken).digest('hex') }, data: { idleExpiresAt: new Date(Date.now() - 1_000) } });
      assert.equal((await call(`/profiles/${profileId}/corrections`, { method: 'POST', cookies: `wivah_session=${expiredOwnerToken}; wivah_csrf=${expiredOwnerCsrf.cookies.wivah_csrf}`, csrf: expiredOwnerCsrf.data.data.csrfToken })).status, 401, 'expired owner session cannot start corrections');

      const [firstCorrectionStart, repeatedCorrectionStart] = await Promise.all([
        call(`/profiles/${profileId}/corrections`, { method: 'POST', ...ownerProof }),
        call(`/profiles/${profileId}/corrections`, { method: 'POST', ...ownerProof }),
      ]);
      assert.equal(firstCorrectionStart.status, 201);
      assert.equal(repeatedCorrectionStart.status, 201);
      assert.equal(firstCorrectionStart.data.data.revision.id, repeatedCorrectionStart.data.data.revision.id, 'concurrent correction starts return one revision');
      const correctionRevision = firstCorrectionStart.data.data.revision;
      assert.equal(correctionRevision.revisionNumber, revision.revisionNumber + 1);
      assert.equal(firstCorrectionStart.data.data.correctionOfRevisionId, revision.id);
      assert.equal(firstCorrectionStart.data.data.latestDecision.reason, changeRequestReason);
      assert.equal(firstCorrectionStart.data.data.visibility, 'PRIVATE');
      assert.equal(firstCorrectionStart.data.data.status, 'DRAFT');
      assert.equal(await prisma.profileRevision.count({ where: { profileId } }), 2, 'only one correction revision is created');
      assert.equal((await prisma.profileRevision.findUniqueOrThrow({ where: { id: revision.id } })).status, 'CHANGES_REQUESTED', 'reviewed revision remains unchanged');
      assert.equal((await prisma.adminProfileDecision.findMany({ where: { profileId } })).length, 1, 'original decision remains in history');
      assert.equal((await call(`/profiles/${profileId}/preview`, { cookies: foreignMemberCookie })).status, 404, 'other members cannot preview the private correction');
      assert.equal((await call('/profiles/search?category=BRIDE&pageSize=20')).data.data.some((item) => item.id === profileId), false, 'correction draft remains excluded from guest search');
      assert.equal((await call('/member/profiles/search?category=BRIDE&pageSize=20', { cookies: foreignMemberCookie })).data.data.some((item) => item.id === profileId), false, 'correction draft remains excluded from member search');

      const updatedCorrection = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { profession: 'Staff software engineer', aboutMe: 'Updated after the review.' }, ...ownerProof });
      assert.equal(updatedCorrection.status, 200);
      const correctionRepeatedAfterSave = await call(`/profiles/${profileId}/corrections`, { method: 'POST', ...ownerProof });
      assert.equal(correctionRepeatedAfterSave.status, 201);
      assert.equal(correctionRepeatedAfterSave.data.data.revision.id, correctionRevision.id, 'repeat start preserves saved correction edits');
      assert.equal(correctionRepeatedAfterSave.data.data.revision.profession, 'Staff software engineer');
      const correctionRelogin = await post('/auth/login', { email: emailContact, password });
      const correctionReloginCookie = `wivah_session=${correctionRelogin.cookies.wivah_session}`;
      const correctionReadBack = (await call('/profiles/me', { cookies: correctionReloginCookie })).data.data.find((item) => item.id === profileId);
      assert.equal(correctionReadBack.revision.id, correctionRevision.id, 'correction draft survives sign-in');
      assert.equal(correctionReadBack.revision.profession, 'Staff software engineer', 'saved correction fields survive sign-in');

      const incompleteCorrection = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { city: null }, ...ownerProof });
      assert.equal(incompleteCorrection.status, 200);
      let correctionDraft = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      const incompleteCorrectionSubmit = await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: correctionDraft.revision.id, revisionUpdatedAt: correctionDraft.revision.updatedAt }, ...ownerProof });
      assert.equal(incompleteCorrectionSubmit.status, 409);
      assert.deepEqual(incompleteCorrectionSubmit.data.fields, ['city']);
      assert.equal((await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId).status, 'DRAFT', 'invalid correction stays private and editable');
      await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { city: 'Bengaluru' }, ...ownerProof });
      correctionDraft = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      const staleCorrectionRevision = correctionDraft.revision;
      await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { aboutMe: 'Saved after the first review.' }, ...ownerProof });
      const staleCorrectionSubmit = await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: staleCorrectionRevision.id, revisionUpdatedAt: staleCorrectionRevision.updatedAt }, ...ownerProof });
      assert.equal(staleCorrectionSubmit.status, 409, 'stale correction submission is rejected');
      correctionDraft = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      assert.deepEqual((await history()).map(row => row.type), ['PROFILE_CHANGES_REQUESTED'], 'stale submission emits nothing');
      const correctionSubmit = await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: correctionDraft.revision.id, revisionUpdatedAt: correctionDraft.revision.updatedAt }, ...ownerProof });
      assert.equal(correctionSubmit.status, 201);
      assert.equal(correctionSubmit.data.data.status, 'PENDING_APPROVAL');
      assert.equal(correctionSubmit.data.data.visibility, 'PRIVATE');
      assert.equal(correctionSubmit.data.data.revision.revisionNumber, 2);
      assert.equal((await call(`/profiles/${profileId}/corrections`, { method: 'POST', ...ownerProof })).status, 409, 'pending correction cannot be started again');
      assert.equal((await call('/profiles/search?category=BRIDE&pageSize=20')).data.data.some((item) => item.id === profileId), false, 'resubmitted correction stays excluded from guest search');
      assert.equal((await call('/member/profiles/search?category=BRIDE&pageSize=20', { cookies: foreignMemberCookie })).data.data.some((item) => item.id === profileId), false, 'resubmitted correction stays excluded from member search until approval');

      const correctionQueueRow = (await call('/admin/profiles', { cookies: adminCookie })).data.data.find((item) => item.id === profileId);
      assert.equal(correctionQueueRow.isResubmission, true);
      assert.equal(correctionQueueRow.revisions[0].revisionNumber, 2);
      const savedCorrectionRevision = await prisma.profileRevision.findUniqueOrThrow({ where: { id: correctionDraft.revision.id } });
      assert.equal(correctionQueueRow.revisions[0].submittedAt, savedCorrectionRevision.submittedAt.toISOString(), 'queue shows the correction submission time');
      assert.equal((await call('/admin/profiles', { cookies: foreignMemberCookie })).status, 401, 'member cannot read the admin review queue');
      const correctionDetail = await call(`/admin/profiles/${profileId}`, { cookies: adminCookie });
      assert.equal(correctionDetail.status, 200);
      assert.equal(correctionDetail.data.data.isResubmission, true);
      assert.equal(correctionDetail.data.data.revisions[0].id, correctionDraft.revision.id);
      assert.equal(correctionDetail.data.data.revisions[1].id, revision.id);
      assert.equal(correctionDetail.data.data.previousDecision.reason, changeRequestReason);
      assert.equal(correctionDetail.data.data.previousDecision.revision.id, revision.id);
      assert.equal(correctionDetail.data.data.revisions[0].profession, 'Staff software engineer');
      assert.equal(correctionDetail.data.data.revisions[1].profession, revision.profession, 'the immediately prior reviewed revision is preserved unchanged');
      const staleCorrectionDecision = await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'APPROVED', revisionId: revision.id } });
      assert.equal(staleCorrectionDecision.status, 409, 'admin cannot decide against an older reviewed revision');
      const secondChangeRequest = await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'CHANGES_REQUESTED', reason: 'Please clarify your updated work details.', revisionId: correctionDraft.revision.id } });
      assert.equal(secondChangeRequest.status, 201, 'admin can request another change on the current correction');
      const secondReviewed = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      assert.equal(secondReviewed.status, 'CHANGES_REQUESTED');
      assert.equal(secondReviewed.latestDecision.revisionId, correctionDraft.revision.id);
      assert.equal((await call(`/profiles/${profileId}/corrections`, { method: 'POST', ...ownerProof })).data.data.revision.revisionNumber, 3, 'a later change request creates the next revision');
      let finalCorrection = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      const delivered = await history();
      assert.deepEqual(delivered.map(row => row.type), ['PROFILE_CHANGES_REQUESTED', 'PROFILE_RESUBMITTED', 'PROFILE_CHANGES_REQUESTED']);
      const first = delivered[0];
      const readAt = new Date();
      await prisma.notification.update({ where: { id: first.id }, data: { readAt } });
      // A real INSERT failure would abort any enclosing PostgreSQL transaction.
      await db.query(`CREATE FUNCTION fail_notice() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'fixture notification outage'; END $$`);
      await db.query('CREATE TRIGGER fail_notice BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION fail_notice()');
      const finalCorrectionSubmit = await call(`/profiles/${profileId}/submit`, { method: 'POST', body: { revisionId: finalCorrection.revision.id, revisionUpdatedAt: finalCorrection.revision.updatedAt }, ...ownerProof });
      assert.equal(finalCorrectionSubmit.status, 201);
      const finalPendingDetail = await call(`/admin/profiles/${profileId}`, { cookies: adminCookie });
      assert.equal(finalPendingDetail.data.data.isResubmission, true);
      assert.equal(finalPendingDetail.data.data.revisions[0].revisionNumber, 3);
      assert.equal(finalPendingDetail.data.data.previousDecision.revision.revisionNumber, 2);
      const approved = await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'APPROVED', revisionId: finalCorrection.revision.id } });
      assert.equal(approved.status, 201);
      assert.equal(approved.data.data.decision, 'APPROVED');
      assert.equal((await call(`/profiles/${profileId}/corrections`, { method: 'POST', ...ownerProof })).status, 409, 'approved profile cannot start another correction without a new admin request');
      assert.equal((await call(`/admin/profiles/${profileId}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'APPROVED', revisionId: finalCorrection.revision.id } })).status, 409);
      assert.equal((await history()).length, 3, 'both deliveries failed while the profile actions succeeded');
      await db.query('DROP TRIGGER fail_notice ON notifications');
      await db.query('DROP FUNCTION fail_notice()');

      // Start a fresh API process with only the persisted database for recovery.
      const recoveryPort = await availablePort();
      const recoveryBase = `http://127.0.0.1:${recoveryPort}/api/v1`;
      const restarted = startApi(recoveryPort);
      try {
        await waitForApi(recoveryBase, restarted);
        const refresh = () => call('/notifications', { server: recoveryBase, cookies: memberCookie });
        const results = await Promise.all([refresh(), refresh()]);
        for (const response of results) assert.equal(response.status, 200);
        await refresh();
        const restored = await history();
        assert.deepEqual(restored.map(row => row.type), [
          'PROFILE_CHANGES_REQUESTED', 'PROFILE_RESUBMITTED', 'PROFILE_CHANGES_REQUESTED',
          'PROFILE_RESUBMITTED', 'PROFILE_APPROVED',
        ]);
        assert.equal(restored[3].sourceKey, finalCorrection.revision.id);
        assert.equal(restored[4].sourceKey, approved.data.data.id);
        assert.equal(restored[0].readAt.getTime(), readAt.getTime());
      } finally {
        restarted.kill();
      }
      const inbox = (suffix = '', cookies = memberCookie) => call('/notifications' + suffix, { cookies });
      const writeNotice = (suffix, proof = ownerProof) => call('/notifications' + suffix, { method: 'POST', ...proof });
      assert.equal((await inbox('', '')).status, 401);
      assert.equal((await inbox('', adminCookie)).status, 403);
      assert.equal((await inbox('?cursor=invalid')).status, 400);
      assert.equal((await inbox('?limit=51')).status, 400);
      const page = await inbox('?limit=2');
      assert.match(page.headers.get('cache-control'), /private, no-store/);
      assert.equal(page.data.meta.unreadCount, 4);
      assert.equal(page.data.data.length, 2);
      assert.equal(page.data.data.some(row => 'reason' in row || 'profileId' in row || 'actorUserId' in row), false);
      const next = '?limit=2&cursor=' + page.data.meta.nextCursor;
      assert.equal((await inbox(next, foreignMemberCookie)).status, 400);
      assert.equal(new Set([...page.data.data, ...(await inbox(next)).data.data].map(row => row.id)).size, 4);
      const latest = page.data.data[0].id;
      const foreignProof = { cookies: foreignMemberCookie + '; wivah_csrf=' + foreignMemberCsrf.cookies.wivah_csrf, csrf: foreignMemberCsrf.data.data.csrfToken };
      assert.equal((await inbox('?filter=unread&cursor=' + page.data.meta.nextCursor)).status, 400);
      assert.equal((await inbox('?filter=private')).status, 400);
      assert.equal((await inbox('/' + latest + '/target', '')).status, 401);
      assert.equal((await inbox('/' + latest + '/target', adminCookie)).status, 403);
      assert.equal((await inbox('/' + latest + '/target')).headers.get('cache-control'), 'private, no-store');
      assert.equal((await writeNotice('/read-all', foreignProof)).data.data.updatedCount, 0);
      assert.equal((await inbox('', foreignMemberCookie)).data.meta.unreadCount, 0);
      assert.equal((await inbox('/' + latest + '/target', foreignMemberCookie)).status, 404);
      assert.equal((await writeNotice('/' + latest + '/read', foreignProof)).status, 404);
      assert.equal((await writeNotice('/read-all', { cookies: memberCookie })).status, 403);
      assert.equal((await writeNotice('/' + latest + '/read', { cookies: memberCookie })).status, 403);
      assert.equal((await inbox('/' + latest + '/target')).data.data.section, 'visibility');
      assert.equal((await inbox('/' + first.id + '/target')).data.data.superseded, true);
      assert.equal((await inbox('?filter=unread')).data.data.length, 4);
      for (let retry = 0; retry < 2; retry++) {
        assert.equal((await writeNotice('/' + latest + '/read')).data.data.unreadCount, 3);
      }
      // Lock one existing row until the UPDATE has taken its statement snapshot.
      const lock = new pg.Client({ connectionString: database.href });
      await lock.connect();
      const batch = writeNotice.bind(null, '/read-all');
      let reading;
      try {
        await lock.query('BEGIN');
        await lock.query('SELECT id FROM notifications WHERE id=$1 FOR UPDATE', [(await history())[1].id]);
        reading = batch();
        const until = Date.now() + 3000;
        let waiting = false;
        while (!waiting && Date.now() < until) {
          const blocked = await lock.query('SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))');
          waiting = blocked.rowCount > 0;
        }
        assert.ok(waiting, 'bulk read reached the locked row');
        const copy = { ...first, id: undefined, sourceKey: 'snapshot-fixture', readAt: null };
        await prisma.notification.create({ data: copy });
      } finally {
        await lock.query('ROLLBACK');
        await lock.end();
      }
      const bulk = await reading;
      assert.equal(bulk.data.data.updatedCount, 3);
      assert.equal(bulk.data.data.unreadCount, 1);
      assert.equal((await inbox('?filter=unread')).data.data.length, 1);
      assert.equal((await batch()).data.data.updatedCount, 1);
      assert.equal((await batch()).data.data.updatedCount, 0);
      assert.equal((await inbox('?filter=unread')).data.data.length, 0);
      await prisma.notification.deleteMany({ where: { profileId, sourceKey: 'snapshot-fixture' } });
      const ownedProfile = await prisma.profile.findUniqueOrThrow({ where: { id: profileId } });
      await prisma.profile.update({ where: { id: profileId }, data: { status: 'SUSPENDED' } });
      try {
        assert.equal((await inbox('/' + latest + '/target')).status, 404);
      } finally {
        await prisma.profile.update({ where: { id: profileId }, data: { status: ownedProfile.status } });
      }
      const revisionsAfterApproval = await prisma.profileRevision.findMany({ where: { profileId }, orderBy: { revisionNumber: 'asc' } });
      assert.deepEqual(revisionsAfterApproval.map(({ revisionNumber, status }) => [revisionNumber, status]), [[1, 'CHANGES_REQUESTED'], [2, 'CHANGES_REQUESTED'], [3, 'APPROVED']], 'approval affects only the current revision and preserves prior review history');
      assert.equal((await prisma.profile.findUniqueOrThrow({ where: { id: profileId } })).publishedRevisionId, finalCorrection.revision.id);
      const auditHistory = (await call(`/admin/profiles/${profileId}/decisions`, { cookies: adminCookie })).data.data[0];
      assert.equal(auditHistory.decision, 'APPROVED');
      assert.equal(auditHistory.actor.email, adminEmail);
      assert.equal(auditHistory.revision.id, finalCorrection.revision.id);
      const ownerReadBack = (await call('/profiles/me', { cookies: memberCookie })).data.data.find((item) => item.id === profileId);
      assert.equal(ownerReadBack.status, 'APPROVED');
      assert.equal(ownerReadBack.latestDecision.decision, 'APPROVED');
      assert.equal(ownerReadBack.visibility, 'REGISTERED_USERS');
      const reviewStatus = await call(`/profiles/${profileId}/review-status`, { cookies: memberCookie });
      assert.equal(reviewStatus.status, 200);
      assert.equal(reviewStatus.data.data.latestDecision.decision, 'APPROVED');
      assert.equal((await call('/profiles/search?category=BRIDE')).data.data.some((item) => item.id === profileId), false, 'guest search remains public-only');
      const ownerRelogin = await post('/auth/login', { email: emailContact, password });
      const retained = await inbox('', 'wivah_session=' + ownerRelogin.cookies.wivah_session);
      assert.equal(retained.status, 200);
      assert.equal(retained.data.meta.unreadCount, 0);
      assert.equal(retained.data.data.find(row => row.id === first.id).readAt, readAt.toISOString());
      assert.equal(retained.data.data.length, 5);

      assert.equal((await call(`/profiles/${profileId}/review-status`, { cookies: `wivah_session=${ownerRelogin.cookies.wivah_session}` })).data.data.latestDecision.decision, 'APPROVED', 'owner feedback remains available after sign-in');
      const memberDiscoveryLogin = await post('/auth/login', { mobileNumber: '90000 00123', password });
      const memberDiscoveryCookie = `wivah_session=${memberDiscoveryLogin.cookies.wivah_session}`;
      assert.equal((await call(`/profiles/${profileId}/review-status`, { cookies: memberDiscoveryCookie })).status, 404, 'review feedback is owner-only');
      const memberSearch = await call('/member/profiles/search?category=BRIDE&pageSize=20', { cookies: memberDiscoveryCookie });
      assert.equal(memberSearch.status, 200);
      assert.ok(memberSearch.data.data.some((item) => item.id === profileId));
      const memberSummary = await call(`/member/profiles/${profileId}/summary`, { cookies: memberDiscoveryCookie });
      assert.equal(memberSummary.status, 200);
      assert.equal('dateOfBirth' in memberSummary.data.data, false);
      assert.equal('email' in memberSummary.data.data, false);
      for (const key of ['heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm']) {
        assert.equal(key in memberSummary.data.data, false, `member summary omits ${key}`);
      }
      for (const key of ['heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm']) {
        assert.equal(key in memberSearch.data.data.find((item) => item.id === profileId), false, `member discovery omits ${key}`);
      }
      assert.equal((await call(`/profiles/${profileId}/public`)).status, 404);

      const secondApproved = await createDiscoveryFixture(prisma, { name: 'Approved Product Designer' });
      const publicWithHeights = await createDiscoveryFixture(prisma, {
        name: 'Public Height Preference Sample',
        visibility: 'PUBLIC',
        city: 'Hyderabad',
        profession: 'Data analyst',
        heightCm: 172,
        preferredHeightMinCm: 160,
        preferredHeightMaxCm: 180,
      });
      const inactiveApproved = await createDiscoveryFixture(prisma, { name: 'Inactive Example', status: 'SUSPENDED', visibility: 'PUBLIC' });
      const privateApproved = await createDiscoveryFixture(prisma, { name: 'Private Example', visibility: 'PRIVATE' });
      const pendingProfile = await createDiscoveryFixture(prisma, { name: 'Pending Example', profileStatus: 'PENDING_APPROVAL', visibility: 'PRIVATE', revisionStatus: 'PENDING_APPROVAL' });
      const firstPage = await call('/member/profiles/search?category=BRIDE&page=1&pageSize=1', { cookies: memberDiscoveryCookie });
      const secondPage = await call('/member/profiles/search?category=BRIDE&page=2&pageSize=1', { cookies: memberDiscoveryCookie });
      assert.equal(firstPage.data.meta.totalItems, 3);
      assert.equal(firstPage.data.meta.totalPages, 3);
      assert.equal(firstPage.data.data.length, 1);
      assert.equal(secondPage.data.meta.page, 2);
      assert.equal(secondPage.data.data.length, 1);
      assert.notEqual(firstPage.data.data[0].id, secondPage.data.data[0].id);
      const filteredSearch = await call('/member/profiles/search?category=BRIDE&city=chennai&keyword=designer', { cookies: memberDiscoveryCookie });
      assert.deepEqual(filteredSearch.data.data.map((item) => item.id), [secondApproved.profileId]);
      const visibleIds = new Set(memberSearch.data.data.map((item) => item.id));
      assert.equal(visibleIds.has(inactiveApproved.profileId), false, 'inactive creators are excluded');
      assert.equal(visibleIds.has(privateApproved.profileId), false, 'private profiles are excluded');
      assert.equal(visibleIds.has(pendingProfile.profileId), false, 'pending profiles are excluded');
      assert.equal((await call('/profiles/search?category=BRIDE&pageSize=20')).data.data.some((item) => item.id === secondApproved.profileId), false, 'registered-user profile is hidden from guest search');
      assert.equal((await call(`/profiles/${secondApproved.profileId}/public`)).status, 404, 'registered-user summary is hidden from guests');
      const guestResultsWithHeights = await call('/profiles/search?category=BRIDE&pageSize=20');
      const guestHeightSummary = guestResultsWithHeights.data.data.find((item) => item.id === publicWithHeights.profileId);
      assert.ok(guestHeightSummary, 'public profile with private physical values is available in guest search');
      for (const key of ['heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm']) {
        assert.equal(key in guestHeightSummary, false, `guest search omits ${key}`);
      }
      const guestDetailWithHeights = await call(`/profiles/${publicWithHeights.profileId}/public`);
      assert.equal(guestDetailWithHeights.status, 200);
      for (const key of ['heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm']) {
        assert.equal(key in guestDetailWithHeights.data.data, false, `guest summary omits ${key}`);
      }
      assert.equal((await call(`/member/profiles/${profileId}/summary`, { cookies: memberCookie })).status, 404, 'profile owner cannot discover their own profile');
      assert.equal((await call(`/member/profiles/${secondApproved.profileId}/summary`, { cookies: memberDiscoveryCookie })).status, 200, 'another active member can open the member-only summary');

      const rejectedEmail = email();
      const rejectedSignup = await signup({ email: rejectedEmail }, { ...profile, gender: 'MAN' });
      const rejectedCookie = `wivah_session=${rejectedSignup.cookies.wivah_session}`;
      const rejectedCsrf = await call('/auth/csrf', { cookies: rejectedCookie });
      const rejectedProof = { cookies: `${rejectedCookie}; wivah_csrf=${rejectedCsrf.cookies.wivah_csrf}`, csrf: rejectedCsrf.data.data.csrfToken };
      let rejectedDraft = (await call('/profiles/me', { cookies: rejectedCookie })).data.data[0];
      const completed = await call(`/profiles/${rejectedDraft.id}/draft`, { method: 'PATCH', body: { maritalStatus: 'NEVER_MARRIED', countryCode: 'IN', city: 'Pune' }, ...rejectedProof });
      assert.equal(completed.status, 200);
      rejectedDraft = (await call('/profiles/me', { cookies: rejectedCookie })).data.data[0];
      assert.equal((await call(`/profiles/${rejectedDraft.id}/corrections`, { method: 'POST', ...rejectedProof })).status, 409, 'a private draft cannot enter the correction flow before an admin change request');
      assert.equal(await prisma.profileRevision.count({ where: { profileId: rejectedDraft.id } }), 1, 'ineligible correction start does not create revision history');
      assert.equal((await call(`/profiles/${rejectedDraft.id}/submit`, { method: 'POST', body: { revisionId: rejectedDraft.revision.id, revisionUpdatedAt: rejectedDraft.revision.updatedAt }, ...rejectedProof })).status, 201);
      const rejectedDetail = await call(`/admin/profiles/${rejectedDraft.id}`, { cookies: adminCookie });
      assert.equal(rejectedDetail.status, 200);
      const rejectedFirstRevision = rejectedDetail.data.data.revisions[0];
      const correctionRequest = await call(`/admin/profiles/${rejectedDraft.id}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'CHANGES_REQUESTED', reason: 'Please clarify your profile summary.', revisionId: rejectedFirstRevision.id } });
      assert.equal(correctionRequest.status, 201);
      const correctionStartForRejection = await call(`/profiles/${rejectedDraft.id}/corrections`, { method: 'POST', ...rejectedProof });
      assert.equal(correctionStartForRejection.status, 201);
      const rejectedCorrection = await call(`/profiles/${rejectedDraft.id}/draft`, { method: 'PATCH', body: { aboutMe: 'Updated profile details for review.' }, ...rejectedProof });
      assert.equal(rejectedCorrection.status, 200);
      rejectedDraft = (await call('/profiles/me', { cookies: rejectedCookie })).data.data[0];
      const correctionResubmission = await call(`/profiles/${rejectedDraft.id}/submit`, { method: 'POST', body: { revisionId: rejectedDraft.revision.id, revisionUpdatedAt: rejectedDraft.revision.updatedAt }, ...rejectedProof });
      assert.equal(correctionResubmission.status, 201);
      const pendingCorrectionDetail = await call(`/admin/profiles/${rejectedDraft.id}`, { cookies: adminCookie });
      assert.equal(pendingCorrectionDetail.data.data.isResubmission, true);
      const rejection = await call(`/admin/profiles/${rejectedDraft.id}/decision`, { method: 'POST', cookies: adminCookie, csrf: adminCsrf, body: { decision: 'REJECTED', reason: 'The corrected submission does not meet review requirements.', revisionId: pendingCorrectionDetail.data.data.revisions[0].id } });
      assert.equal(rejection.status, 201);
      assert.equal(rejection.data.data.decision, 'REJECTED');
      const rejectedCorrectionState = (await call('/profiles/me', { cookies: rejectedCookie })).data.data[0];
      assert.equal(rejectedCorrectionState.status, 'REJECTED');
      assert.equal(rejectedCorrectionState.latestDecision.reason, 'The corrected submission does not meet review requirements.');
      assert.equal((await call(`/profiles/${rejectedDraft.id}/corrections`, { method: 'POST', ...rejectedProof })).status, 409, 'rejected correction cannot be restarted under the current MVP rules');
      const rejectedCorrectionHistory = await prisma.profileRevision.findMany({ where: { profileId: rejectedDraft.id }, orderBy: { revisionNumber: 'asc' } });
      assert.deepEqual(rejectedCorrectionHistory.map(({ revisionNumber, status }) => [revisionNumber, status]), [[1, 'CHANGES_REQUESTED'], [2, 'REJECTED']], 'rejecting a correction changes only its current revision and preserves the prior decision basis');
      const rejectedCorrectionDecisions = await prisma.adminProfileDecision.findMany({ where: { profileId: rejectedDraft.id }, orderBy: { createdAt: 'asc' } });
      assert.deepEqual(rejectedCorrectionDecisions.map(({ decision, revisionId }) => [decision, revisionId]), [['CHANGES_REQUESTED', rejectedCorrectionHistory[0].id], ['REJECTED', rejectedCorrectionHistory[1].id]]);
      assert.equal((await call(`/member/profiles/${rejectedDraft.id}/summary`, { cookies: memberDiscoveryCookie })).status, 404, 'rejected correction remains unavailable to other members');
      const paginatedRejected = await call('/admin/profiles?status=REJECTED&page=1&pageSize=1', { cookies: adminCookie });
      assert.ok(paginatedRejected.data.data.some((item) => item.id === rejectedDraft.id));
      assert.equal(paginatedRejected.data.meta.pageSize, 1);
      assert.equal(paginatedRejected.data.meta.totalItems, 1);
      assert.equal(paginatedRejected.data.meta.totalPages, 1);
      assert.equal((await call('/admin/profiles?status=APPROVED', { cookies: adminCookie })).data.data.find((item) => item.id === profileId).revisions[0].displayName, 'Pilot Example');
      assert.equal((await call('/admin/profiles?status=REJECTED', { cookies: adminCookie })).data.data.find((item) => item.id === rejectedDraft.id).revisions[0].displayName, profile.displayName);
      assert.equal((await call(`/member/profiles/${rejectedDraft.id}/summary`, { cookies: memberDiscoveryCookie })).status, 404);
      const existingDraftId = (await prisma.profile.findFirstOrThrow({ where: { createdBy: { mobileNumber: '+919000000123' } }, select: { id: true } })).id;
      assert.equal((await call(`/admin/profiles/${existingDraftId}`, { cookies: adminCookie })).status, 404, 'drafts are excluded from admin submitted detail');

      const logout = await call('/admin/auth/logout', { method: 'POST', cookies: adminCookie, csrf: adminCsrf });
      assert.equal(logout.status, 204);
      assert.equal((await call('/admin/auth/session', { cookies: adminCookie })).status, 401);
      await prisma.passwordAuthAttempt.deleteMany({ where: { operation: 'ADMIN_LOGIN' } });
      const expiringAdmin = await post('/admin/auth/login', { email: adminEmail, password: adminPassword });
      const expiredToken = expiringAdmin.cookies.wivah_session;
      await prisma.session.update({ where: { secretHash: createHash('sha256').update(expiredToken).digest('hex') }, data: { idleExpiresAt: new Date(Date.now() - 1_000) } });
      assert.equal((await call('/admin/auth/session', { cookies: `wivah_session=${expiredToken}` })).status, 401, 'expired admin session is rejected');
    });

    await t.test('signup transaction rolls back account and draft on session failure', async () => {
      const contact = email();
      await db.query(`CREATE FUNCTION reject_fixture_session() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture session failure'; END $$`);
      await db.query('CREATE TRIGGER reject_fixture_session BEFORE INSERT ON sessions FOR EACH ROW EXECUTE FUNCTION reject_fixture_session()');
      try {
        const failed = await signup({ email: contact });
        assert.equal(failed.status, 500);
        assert.equal(await prisma.user.count({ where: { email: contact } }), 0);
        assert.equal(await prisma.profile.count({ where: { createdBy: { email: contact } } }), 0);
      } finally {
        await db.query('DROP TRIGGER reject_fixture_session ON sessions');
      }
    });

    await t.test('CSRF and session expiry, logout, and restricted accounts', async () => {
      const login = () => post('/auth/login', { email: emailContact.toUpperCase(), password: password.normalize('NFD') });
      const anotherLogin = await login();
      assert.equal(anotherLogin.status, 200);
      const another = `wivah_session=${anotherLogin.cookies.wivah_session}`;
      assert.equal((await call('/auth/session', { cookies: another })).data.data.passwordPilot, true);
      assert.equal((await call('/profiles', { method: 'POST', cookies: emailCookie })).status, 403);
      const csrf = await call('/auth/csrf', { cookies: emailCookie });
      const proof = { cookies: `${emailCookie}; wivah_csrf=${csrf.cookies.wivah_csrf}`, csrf: csrf.data.data.csrfToken };
      assert.equal((await call('/profiles', { method: 'POST', ...proof })).status, 403);
      assert.equal((await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { displayName: 'Updated Example' }, ...proof })).status, 409);
      assert.equal((await call('/profiles/me', { cookies: emailCookie })).data.data[0].revision.displayName, 'Pilot Example');
      assert.equal((await call('/auth/logout', { method: 'POST', ...proof })).status, 204);
      assert.equal((await call('/auth/session', { cookies: emailCookie })).status, 401);
      assert.equal((await call('/auth/session', { cookies: another })).status, 200);

      const third = await login();
      const thirdCookie = `wivah_session=${third.cookies.wivah_session}`;
      const csrfAll = await call('/auth/csrf', { cookies: another });
      assert.equal((await call('/auth/logout-all', { method: 'POST', cookies: `${another}; wivah_csrf=${csrfAll.cookies.wivah_csrf}`, csrf: csrfAll.data.data.csrfToken })).status, 204);
      assert.equal((await call('/auth/session', { cookies: thirdCookie })).status, 401);
      for (const expiry of ['idleExpiresAt', 'absoluteExpiresAt']) {
        const signedIn = await login();
        assert.equal(signedIn.status, 200);
        const opaque = signedIn.cookies.wivah_session;
        await prisma.session.update({ where: { secretHash: createHash('sha256').update(opaque).digest('hex') }, data: { [expiry]: new Date(Date.now() - 1_000) } });
        assert.equal((await call('/auth/session', { cookies: `wivah_session=${opaque}` })).status, 401);
      }
      // Earlier correction-flow integration cases perform extra member logins.
      // Reset this fixture's login throttle before comparing neutral auth errors.
      await prisma.passwordAuthAttempt.deleteMany({ where: { operation: 'LOGIN' } });
      const unknown = await post('/auth/login', { email: email(), password });
      const wrong = await post('/auth/login', { email: emailContact, password: `${password} wrong` });
      await prisma.user.update({ where: { email: emailContact }, data: { status: 'SUSPENDED' } });
      const suspended = await login();
      assert.equal(unknown.status, 401);
      assert.deepEqual(unknown.data, wrong.data);
      assert.deepEqual(unknown.data, suspended.data);
    });

    await t.test('identifier and IP throttles expire without leaking registration status', async () => {
      await prisma.passwordAuthAttempt.deleteMany();
      const signupContact = email();
      for (let i = 0; i < 5; i++) assert.equal((await signup({ email: signupContact }, profile, 'tiny')).status, 400);
      const capped = await signup({ email: signupContact.toUpperCase() });
      assert.equal(capped.status, 429);
      assert.ok(Number(capped.headers.get('Retry-After')) > 0);
      for (let i = 0; i < 15; i++) assert.equal((await signup({ email: email() }, profile, 'tiny')).status, 400);
      assert.equal((await signup({ email: email() })).status, 429);
      await prisma.passwordAuthAttempt.updateMany({ data: { createdAt: new Date(Date.now() - 16 * 60_000) } });
      assert.equal((await signup({ email: signupContact })).status, 201);

      const loginContact = email();
      for (let i = 0; i < 10; i++) assert.equal((await post('/auth/login', { email: loginContact, password })).status, 401);
      assert.equal((await post('/auth/login', { email: loginContact.toUpperCase(), password })).status, 429);
      for (let i = 0; i < 40; i++) assert.equal((await post('/auth/login', { email: email(), password: 'tiny' })).status, 401);
      assert.equal((await post('/auth/login', { email: email(), password })).status, 429);
      await prisma.passwordAuthAttempt.updateMany({ data: { createdAt: new Date(Date.now() - 16 * 60_000) } });
      assert.equal((await post('/auth/login', { email: signupContact, password })).status, 200);
    });

    await t.test('OTP cooldown, per-email send cap and per-IP request cap survive replacement', async () => {
      await prisma.otpVerificationFailure.deleteMany();
      await prisma.otpChallenge.deleteMany();
      const target = email();
      await post('/auth/otp/request', { email: target, purpose: 'REGISTRATION' });
      await post('/auth/otp/resend', { email: target, purpose: 'REGISTRATION' });
      assert.equal(await prisma.otpChallenge.count({ where: { email: target } }), 1, 'cooldown does not issue a second challenge');
      for (let index = 1; index < 5; index += 1) {
        await sleep(1_100);
        await post('/auth/otp/resend', { email: target, purpose: 'REGISTRATION' });
      }
      assert.equal(await prisma.otpChallenge.count({ where: { email: target } }), 5);
      await sleep(1_100);
      await post('/auth/otp/resend', { email: target, purpose: 'REGISTRATION' });
      assert.equal(await prisma.otpChallenge.count({ where: { email: target } }), 5, 'hourly email cap prevents a sixth challenge');

      await prisma.otpChallenge.deleteMany();
      const requests = await Promise.all(Array.from({ length: 21 }, (_, index) => post('/auth/otp/request', {
        email: `send-ip-${index}@example.test`, purpose: 'REGISTRATION',
      })));
      assert.ok(requests.every(({ status }) => status === 202));
      assert.equal(await prisma.otpChallenge.count(), 20, 'IP request cap is shared across distinct addresses');

      await prisma.otpChallenge.deleteMany();
      await prisma.otpVerificationFailure.deleteMany();
      const lockedEmail = email();
      await post('/auth/otp/request', { email: lockedEmail, purpose: 'REGISTRATION' });
      for (let index = 0; index < 5; index += 1) {
        assert.equal((await post('/auth/otp/verify', { email: lockedEmail, purpose: 'REGISTRATION', code: '999999' })).status, 400);
      }
      assert.equal((await post('/auth/otp/verify', { email: lockedEmail, purpose: 'REGISTRATION', code: '000000' })).status, 400, 'the correct code is rejected after five guesses');
    });
  } finally {
    if (rollback?.exitCode === null && rollback.signalCode === null) {
      const stopped = once(rollback, 'exit');
      rollback.kill();
      await stopped;
    }
    if (peer?.exitCode === null && peer.signalCode === null) {
      const stopped = once(peer, 'exit');
      peer.kill();
      await stopped;
    }
    if (child?.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit');
      child.kill();
      await closed;
    }
    await Promise.all([prisma.$disconnect(), db.end()]);
    await admin.query(`DROP DATABASE ${name}`);
  }
});

async function availablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  return port;
}

async function waitForApi(base, child) {
  let logs = '';
  for (const stream of [child.stderr, child.stdout]) {
    stream.on('data', (chunk) => { logs = (logs + chunk).slice(-2500); });
  }
  for (let attempt = 0; attempt < 50 && child.exitCode === null; attempt++) {
    try {
      if ((await fetch(`${base}/health`, { signal: AbortSignal.timeout(1_000) })).ok) return () => logs;
    } catch { /* Wait for listening. */ }
    await sleep(100);
  }
  throw new Error(`Fixture API failed to start: ${logs}`);
}
