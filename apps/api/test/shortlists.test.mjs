import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { createRequire } from 'node:module';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import sharp from 'sharp';
import argon2 from 'argon2';

const require = createRequire(import.meta.url);
const { interestResendAvailableAt, isInterestCooldownActive } = require('../dist/apps/api/src/interests/interest-cooldown.js');
const COOLDOWN_MS = 72 * 60 * 60_000;

const webOrigin = 'http://127.0.0.1:5173';
const password = 'Example passphrase — blue river';

test('private member shortlist journey', { timeout: 90_000 }, async (t) => {
  const database = new URL(process.env.DATABASE_URL);
  assert.equal(database.hostname, '127.0.0.1');
  assert.equal(database.pathname, '/wivah_dev_v2', 'integration fixtures must use the clean replacement database');
  const name = `wivah_shortlist_test_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: database.href });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  database.pathname = `/${name}`;
  database.search = '';
  const db = new pg.Client({ connectionString: database.href });
  let child;
  try {
    await db.connect();
    const migrations = new URL('../prisma/migrations/', import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true })).filter((entry) => entry.isDirectory());
    const migrationNames = folders.map((entry) => entry.name).sort();
    const jobsMigrationName = migrationNames.find((folder) => folder.endsWith('_photo_jobs'));
    const interestNotificationsMigration = migrationNames.find((folder) => folder.endsWith('_member_interest_notifications'));
    assert.ok(jobsMigrationName);
    assert.ok(interestNotificationsMigration);
    for (const folder of migrationNames.filter((name) => name !== jobsMigrationName && name !== interestNotificationsMigration)) await db.query(await readFile(new URL(`${folder}/migration.sql`, migrations), 'utf8'));
    const seed = spawn(process.execPath, [new URL('../prisma/seed.mjs', import.meta.url).pathname], { env: { ...process.env, DATABASE_URL: database.href, NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let seedOutput = '';
    seed.stdout.on('data', (chunk) => { seedOutput += chunk; });
    seed.stderr.on('data', (chunk) => { seedOutput += chunk; });
    assert.equal((await once(seed, 'exit'))[0], 0, seedOutput);
    const legacyNotice = await db.query(`INSERT INTO notifications(id,"recipientId",type,"sourceKey","profileId","revisionId","occurredAt","readAt")
      SELECT $1,p."createdByUserId",'PROFILE_APPROVED',$2,p.id,r.id,NOW()-INTERVAL '2 days',NOW()-INTERVAL '1 day'
      FROM profiles p JOIN profile_revisions r ON r.id=p."publishedRevisionId" LIMIT 1
      RETURNING id,"recipientId","profileId","revisionId","occurredAt","readAt"`, [randomUUID(), `migration-preserve-${randomUUID()}`]);
    assert.equal(legacyNotice.rowCount, 1, 'fixture includes a populated, already-read review notice before the interest migration');
    await db.query(await readFile(new URL(`${interestNotificationsMigration}/migration.sql`, migrations), 'utf8'));
    const preservedNotice = await db.query('SELECT id,"recipientId","profileId","revisionId","occurredAt","readAt" FROM notifications WHERE id=$1', [legacyNotice.rows[0].id]);
    assert.deepEqual(preservedNotice.rows[0], legacyNotice.rows[0], 'interest migration preserves existing review targets, event time and read time');
    // Public discovery now requires one approved photo even when guest preview
    // is disabled. A metadata-only synthetic fixture is enough for this API test.
    const publicRevisions = await db.query(`SELECT "publishedRevisionId" FROM profiles WHERE "publishedRevisionId" IS NOT NULL`);
    for (const revision of publicRevisions.rows) await db.query(`INSERT INTO member_photos (id, "revisionId", processing, moderation, guest, position) VALUES ($1,$2,'READY','APPROVED',false,0)`, [randomUUID(), revision.publishedRevisionId]);
    const legacyRevisionId = publicRevisions.rows[0].publishedRevisionId;
    const legacyProcessingId = randomUUID();
    const legacyExpiredId = randomUUID();
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,position,attempts) VALUES($1,$3,'PROCESSING',1,2),($2,$3,'EXPIRED',2,0)`,[legacyProcessingId,legacyExpiredId,legacyRevisionId]);
    await db.query(await readFile(new URL(`${jobsMigrationName}/migration.sql`,migrations),'utf8'));
    const backfill = await db.query(`SELECT "jobKey","attemptCount" FROM photo_jobs WHERE "jobKey" IN ($1,$2) ORDER BY "jobKey"`,[`process:${legacyProcessingId}`,`delete-source:${legacyExpiredId}`]);
    assert.equal(backfill.rows.length,2,'the migration must backfill processing and expired photo work');
    assert.equal(backfill.rows.find(row=>row.jobKey===`process:${legacyProcessingId}`).attemptCount,2);
    const adminEmail=`photo-admin-${randomUUID()}@example.test`;
    const adminPassword='Local photo review pilot passphrase';
    const adminId=randomUUID();
    await db.query(`INSERT INTO users(id,email,"passwordHash",status,"updatedAt") VALUES($1,$2,$3,'ACTIVE',NOW())`,[adminId,adminEmail,await argon2.hash(adminPassword,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1})]);
    await db.query(`INSERT INTO user_roles("userId",role) VALUES($1,'ADMIN')`,[adminId]);

    const port = await availablePort();
    const base = `http://127.0.0.1:${port}/api/v1`;
    async function startApi() {
      child = spawn(process.execPath, [new URL('../dist/apps/api/src/main.js', import.meta.url).pathname], {
        env: { ...process.env, NODE_ENV: 'development', DATABASE_URL: database.href, PORT: String(port), WEB_ORIGIN: webOrigin, LOCAL_PASSWORD_AUTH_ENABLED: 'true', ADMIN_PILOT_ENABLED:'true', PASSWORD_PILOT_RATE_LIMIT_SECRET: randomBytes(32).toString('hex'), RESEND_API_KEY: '' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let logs = '';
      child.stdout.on('data', (chunk) => { logs += chunk; });
      child.stderr.on('data', (chunk) => { logs += chunk; });
      for (let i = 0; i < 50; i++) {
        try { if ((await fetch(`${base}/health`)).ok) return; } catch { /* wait */ }
        if (i === 49) assert.fail(`API did not start: ${logs}`);
        await sleep(100);
      }
    }
    await startApi();
    async function restartApi() {
      const previous = child;
      const exited = once(previous, 'exit');
      previous.kill('SIGTERM');
      await exited;
      await startApi();
    }

    async function call(path, { method = 'GET', body, cookie = '', csrf = '', origin = webOrigin } = {}) {
      if (method === 'POST' && csrf && path === '/interests' && body?.recipientProfileId && !body.consentProof) {
        const preview = await fetch(`${base}/interests/preview/${encodeURIComponent(body.recipientProfileId)}`, { headers: { Origin: origin, Cookie: cookie } });
        body = { ...body, consentProof: (await preview.json()).data.consentProof };
      }
      const acceptMatch = method === 'POST' ? path.match(/^\/interests\/([^/]+)\/accept$/) : null;
      if (csrf && acceptMatch && !body?.consentProof) {
        const preview = await fetch(`${base}/interests/${encodeURIComponent(acceptMatch[1])}/contact-preview`, { headers: { Origin: origin, Cookie: cookie } });
        body = { consentProof: (await preview.json()).data.consentProof };
      }
      const headers = { Origin: origin };
      if (body) headers['Content-Type'] = 'application/json';
      if (cookie) headers.Cookie = cookie;
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const response = await fetch(`${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
      return { status: response.status, body: await response.json().catch(() => null), cookies: response.headers.getSetCookie() };
    }
    async function account({ mobileOnly = false } = {}) {
      const email = `shortlist-${randomUUID()}@example.test`;
      const mobileNumber = mobileOnly ? `+9190${String(randomInt(10000000, 99999999))}` : undefined;
      const identifier = mobileOnly ? { mobileNumber } : { email };
      const result = await call('/auth/register', { method: 'POST', body: { ...identifier, password, signupProfile: { displayName: 'Fictional Pilot', gender: 'MAN', dateOfBirth: '1990-04-12' } } });
      assert.equal(result.status, 201, JSON.stringify(result.body));
      const session = result.cookies.find((item) => item.startsWith('wivah_session='))?.split(';')[0];
      assert.ok(session);
      const csrfResult = await call('/auth/csrf', { cookie: session });
      assert.equal(csrfResult.status, 200);
      const csrfCookie = csrfResult.cookies.find((item) => item.startsWith('wivah_csrf='))?.split(';')[0];
      assert.ok(csrfCookie);
      return { email: mobileOnly ? null : email, mobileNumber, cookie: `${session}; ${csrfCookie}`, csrf: csrfResult.body.data.csrfToken };
    }
    async function loginAgain(identifier) {
      const result = await call('/auth/login', { method: 'POST', body: { ...identifier, password } });
      assert.equal(result.status, 200, JSON.stringify(result.body));
      const session = result.cookies.find((item) => item.startsWith('wivah_session='))?.split(';')[0];
      assert.ok(session);
      const csrfResult = await call('/auth/csrf', { cookie: session });
      assert.equal(csrfResult.status, 200);
      const csrfCookie = csrfResult.cookies.find((item) => item.startsWith('wivah_csrf='))?.split(';')[0];
      assert.ok(csrfCookie);
      return { cookie: `${session}; ${csrfCookie}`, csrf: csrfResult.body.data.csrfToken };
    }
    const first = await account();
    const second = await account();
    const secondOtherDevice = await loginAgain({ email: second.email });
    const interestSender = await account();
    const interestRecipient = await account();
    async function approveTestProfile(accountDetails) {
      const mine = await call('/profiles/me', { cookie: accountDetails.cookie });
      const profileId = mine.body.meta.primaryProfileId;
      const revision = (await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1', [profileId])).rows[0].id;
      await db.query('UPDATE profile_revisions SET status=\'APPROVED\' WHERE id=$1', [revision]);
      await db.query('UPDATE profiles SET status=\'APPROVED\', visibility=\'REGISTERED_USERS\', "publishedRevisionId"=$2 WHERE id=$1', [profileId, revision]);
      return profileId;
    }
    const senderProfileId = await approveTestProfile(interestSender);
    const recipientProfileId = await approveTestProfile(interestRecipient);
    await db.query('UPDATE users SET "mobileNumber"=$2 WHERE email=$1', [interestRecipient.email, '+919876543210']);
    const senderPreview = await call(`/interests/preview/${recipientProfileId}`, { cookie: interestSender.cookie });
    assert.equal(senderPreview.status, 200);
    assert.equal(senderPreview.body.data.action, 'SEND');
    assert.ok(senderPreview.body.data.profile.profileCode.startsWith('WV-'));
    assert.equal(senderPreview.body.data.senderPreview.id, senderProfileId);
    assert.equal(senderPreview.body.data.ownContacts.email, interestSender.email);
    assert.equal(senderPreview.body.data.ownContacts.mobileNumber, null);
    assert.equal('email' in senderPreview.body.data.profile, false);
    assert.equal('mobileNumber' in senderPreview.body.data.profile, false);
    assert.equal((await call('/interests', { method: 'POST', body: { recipientProfileId }, cookie: interestSender.cookie })).status, 403, 'interest writes require CSRF');
    await db.query(`CREATE FUNCTION test_fail_interest_received() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.type::text = 'INTEREST_RECEIVED' THEN RAISE EXCEPTION 'injected notice failure'; END IF; RETURN NEW; END; $$`);
    await db.query('CREATE TRIGGER test_fail_interest_received BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION test_fail_interest_received()');
    const interestWrites = await Promise.all([1, 2].map(() => call('/interests', { method: 'POST', body: { recipientProfileId }, cookie: interestSender.cookie, csrf: interestSender.csrf })));
    await db.query('DROP TRIGGER test_fail_interest_received ON notifications');
    await db.query('DROP FUNCTION test_fail_interest_received()');
    assert.equal(interestWrites.filter((result) => result.status === 201).length, 1, 'concurrent duplicate sends create one request');
    assert.equal(interestWrites.filter((result) => result.status === 409).length, 1);
    const interestId = interestWrites.find((result) => result.status === 201).body.data.id;
    assert.equal((await db.query('SELECT status FROM interests WHERE id=$1', [interestId])).rows[0].status, 'PENDING', 'notification insert failure does not roll back the committed send');
    assert.equal(Number((await db.query('SELECT count(*) FROM notifications WHERE "recipientId"=$1 AND "interestId"=$2 AND type=\'INTEREST_RECEIVED\'', [(await db.query('SELECT id FROM users WHERE email=$1', [interestSender.email])).rows[0].id, interestId])).rows[0].count), 0, 'sender receives no send confirmation');
    await db.query('DELETE FROM notifications WHERE "interestId"=$1 AND type=\'INTEREST_RECEIVED\'', [interestId]);
    await restartApi();
    const receivedNotices = await call('/notifications?filter=all', { cookie: interestRecipient.cookie });
    let receivedNotice = receivedNotices.body.data.find((item) => item.type === 'INTEREST_RECEIVED');
    assert.ok(receivedNotice, 'a missing received notice is recovered from committed interest history');
    assert.equal(Object.hasOwn(receivedNotice, 'interestId'), false, 'inbox rows omit private interest identifiers');
    assert.equal(Object.hasOwn(receivedNotice, 'email'), false, 'inbox rows omit account contacts');
    assert.equal(receivedNotices.body.meta.unreadCount, 1);
    assert.equal(new Date(receivedNotice.occurredAt).toISOString(), (await db.query(`SELECT to_char("createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt" FROM interests WHERE id=$1`, [interestId])).rows[0].createdAt);
    assert.equal((await call('/notifications?filter=all', { cookie: interestRecipient.cookie })).body.data.filter((item) => item.type === 'INTEREST_RECEIVED').length, 1, 'retries do not duplicate received notices');
    assert.equal((await call(`/notifications/${receivedNotice.id}/read`, { method: 'POST', cookie: interestRecipient.cookie })).status, 403, 'notification read changes require CSRF');
    assert.equal((await call(`/notifications/${receivedNotice.id}/read`, { method: 'POST', cookie: interestRecipient.cookie, csrf: interestRecipient.csrf })).status, 200);
    const retainedReadAt = (await call('/notifications?filter=all', { cookie: interestRecipient.cookie })).body.data.find((item) => item.id === receivedNotice.id).readAt;
    assert.ok(retainedReadAt, 'the recovered notice can be marked read');
    assert.equal((await call('/notifications?filter=all', { cookie: interestRecipient.cookie })).body.data.find((item) => item.id === receivedNotice.id).readAt, retainedReadAt, 'recovery retries preserve read state');
    await db.query('DELETE FROM notifications WHERE id=$1', [receivedNotice.id]);
    await db.query('UPDATE profiles SET visibility=\'PRIVATE\' WHERE id=$1', [recipientProfileId]);
    await call('/notifications?filter=all', { cookie: interestRecipient.cookie });
    assert.equal(Number((await db.query('SELECT count(*) FROM notifications WHERE "interestId"=$1', [interestId])).rows[0].count), 0, 'recovery skips an owner profile that is no longer eligible');
    await db.query('UPDATE profiles SET visibility=\'PUBLIC\' WHERE id=$1', [recipientProfileId]);
    receivedNotice = (await call('/notifications?filter=all', { cookie: interestRecipient.cookie })).body.data.find((item) => item.type === 'INTEREST_RECEIVED');
    assert.ok(receivedNotice, 'recovery resumes after owner eligibility returns');
    assert.equal((await call(`/notifications/${receivedNotice.id}/target`, { cookie: interestRecipient.cookie })).body.data.interestId, interestId);
    assert.equal((await call(`/notifications/${receivedNotice.id}/target`, { cookie: interestSender.cookie })).status, 404, 'notification targets are owner-scoped');
    assert.equal((await call(`/notifications/${receivedNotice.id}/target`)).status, 401, 'notification targets require a session');
    assert.equal((await call(`/interests/${interestId}/notification-entry`, { cookie: first.cookie })).status, 404, 'exact entry lookup is participant-scoped');
    assert.equal((await call(`/interests/${interestId}/notification-entry`, { cookie: interestRecipient.cookie })).body.meta.direction, 'received');
    const receivedInterests = await call('/interests/received', { cookie: interestRecipient.cookie });
    assert.equal(receivedInterests.status, 200);
    assert.equal(receivedInterests.body.meta.pendingReceivedCount, 1);
    assert.equal(receivedInterests.body.data[0].summary.id, senderProfileId);
    assert.equal((await call('/interests/sent', { cookie: interestSender.cookie })).body.data[0].status, 'PENDING');
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 404, 'pending interests never reveal contacts');
    assert.equal((await call(`/interests/${interestId}/accept`, { method: 'POST', cookie: interestSender.cookie, csrf: interestSender.csrf })).status, 404, 'senders cannot accept their own interest');
    const recipientContactPreview = await call(`/interests/${interestId}/contact-preview`, { cookie: interestRecipient.cookie });
    assert.equal(recipientContactPreview.body.data.ownContacts.email, interestRecipient.email);
    assert.equal(recipientContactPreview.body.data.ownContacts.mobileNumber, '+919876543210');
    await db.query(`CREATE FUNCTION test_fail_interest_accepted() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.type::text = 'INTEREST_ACCEPTED' THEN RAISE EXCEPTION 'injected notice failure'; END IF; RETURN NEW; END; $$`);
    await db.query('CREATE TRIGGER test_fail_interest_accepted BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION test_fail_interest_accepted()');
    assert.equal((await call(`/interests/${interestId}/accept`, { method: 'POST', cookie: interestRecipient.cookie, csrf: interestRecipient.csrf })).status, 200);
    await db.query('DROP TRIGGER test_fail_interest_accepted ON notifications');
    await db.query('DROP FUNCTION test_fail_interest_accepted()');
    assert.equal((await db.query('SELECT status FROM interests WHERE id=$1', [interestId])).rows[0].status, 'ACCEPTED', 'notification insert failure does not roll back committed acceptance');
    await db.query('DELETE FROM notifications WHERE "interestId"=$1 AND type=\'INTEREST_ACCEPTED\'', [interestId]);
    await restartApi();
    const acceptedNotices = await call('/notifications?filter=all', { cookie: interestSender.cookie });
    const acceptedNotice = acceptedNotices.body.data.find((item) => item.type === 'INTEREST_ACCEPTED');
    assert.ok(acceptedNotice, 'a missing acceptance notice is recovered after API restart');
    assert.equal(acceptedNotices.body.data.filter((item) => item.type === 'INTEREST_ACCEPTED').length, 1);
    assert.equal(Number((await db.query('SELECT count(*) FROM notifications WHERE "recipientId"=$1 AND "interestId"=$2 AND type=\'INTEREST_ACCEPTED\'', [(await db.query('SELECT id FROM users WHERE email=$1', [interestRecipient.email])).rows[0].id, interestId])).rows[0].count), 0, 'recipient does not receive the sender acceptance notice');
    assert.equal((await call(`/notifications/${acceptedNotice.id}/target`, { cookie: interestSender.cookie })).body.data.tab, 'sent');
    assert.equal((await call(`/interests/${interestId}/notification-entry`, { cookie: interestSender.cookie })).body.meta.direction, 'sent');
    await db.query('UPDATE profiles SET visibility=\'PRIVATE\' WHERE id=$1', [recipientProfileId]);
    assert.equal((await call(`/notifications/${acceptedNotice.id}/target`, { cookie: interestSender.cookie })).status, 404, 'current visibility is rechecked when opening an accepted notice');
    await db.query('UPDATE profiles SET visibility=\'PUBLIC\' WHERE id=$1', [recipientProfileId]);
    assert.equal((await call('/interests/sent', { cookie: interestSender.cookie })).body.data[0].status, 'ACCEPTED');
    assert.equal((await call('/interests/received', { cookie: interestRecipient.cookie })).body.meta.pendingReceivedCount, 0);
    const senderContacts = await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie });
    assert.equal(senderContacts.body.data.email, interestRecipient.email);
    assert.equal(senderContacts.body.data.mobileNumber, '+919876543210');
    const recipientContacts = await call(`/interests/${interestId}/contact-details`, { cookie: interestRecipient.cookie });
    assert.equal(recipientContacts.body.data.email, interestSender.email);
    assert.equal(recipientContacts.body.data.mobileNumber, null);
    assert.equal((await call(`/interests/${interestId}/contact-details`)).status, 401, 'contact reads require an active session');
    assert.equal(Object.hasOwn((await call('/interests/sent', { cookie: interestSender.cookie })).body.data[0], 'email'), false, 'interest list responses never contain account contacts');
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: first.cookie })).status, 404, 'unrelated accounts cannot view contacts');
    await db.query('UPDATE profiles SET visibility=\'PRIVATE\' WHERE id=$1', [recipientProfileId]);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 404, 'contacts are withheld after counterpart visibility is revoked');
    await db.query('UPDATE profiles SET visibility=\'REGISTERED_USERS\' WHERE id=$1', [recipientProfileId]);
    await db.query('DELETE FROM interest_contact_consents WHERE "interestId"=$1', [interestId]);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 404, 'accepted legacy interests remain private until each participant agrees');
    const senderLegacyPreview = await call(`/interests/${interestId}/contact-preview`, { cookie: interestSender.cookie });
    assert.equal((await call(`/interests/${interestId}/contact-consent`, { method: 'POST', body: { consentProof: senderLegacyPreview.body.data.consentProof }, cookie: interestSender.cookie, csrf: interestSender.csrf })).status, 200);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 404, 'one legacy consent does not disclose either contact');
    const recipientLegacyPreview = await call(`/interests/${interestId}/contact-preview`, { cookie: interestRecipient.cookie });
    assert.equal((await call(`/interests/${interestId}/contact-consent`, { method: 'POST', body: { consentProof: recipientLegacyPreview.body.data.consentProof }, cookie: interestRecipient.cookie, csrf: interestRecipient.csrf })).status, 200);
    assert.equal((await call(`/interests/${interestId}/contact-consent`, { method: 'POST', body: { consentProof: recipientLegacyPreview.body.data.consentProof }, cookie: interestRecipient.cookie, csrf: interestRecipient.csrf })).status, 200, 'legacy consent is idempotent');
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 200);
    const consentVersion = (await db.query('SELECT "policyVersion" FROM interest_contact_consents WHERE "interestId"=$1 LIMIT 1', [interestId])).rows[0].policyVersion;
    assert.equal(consentVersion, 'contact-sharing-v1');
    await db.query('UPDATE interest_contact_consents SET "policyVersion"=\'retired-policy\' WHERE "interestId"=$1 AND "participantProfileId"=$2', [interestId, senderProfileId]);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 404, 'consent from a retired policy version cannot reveal contacts');
    const refreshedSenderPreview = await call(`/interests/${interestId}/contact-preview`, { cookie: interestSender.cookie });
    assert.equal((await call(`/interests/${interestId}/contact-consent`, { method: 'POST', body: { consentProof: refreshedSenderPreview.body.data.consentProof }, cookie: interestSender.cookie, csrf: interestSender.csrf })).status, 200);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 200, 'current policy consent restores access');
    const updatedContact = `updated-${randomUUID()}@example.test`;
    await db.query('UPDATE users SET email=$2 WHERE email=$1', [interestRecipient.email, updatedContact]);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).body.data.email, updatedContact, 'ongoing consent reveals the current email after an account contact update');
    const firstProfileId = await approveTestProfile(first);
    const secondProfileId = await approveTestProfile(second);
    const mobileOnlyMember = await account({ mobileOnly: true });
    const mobileLogin = await loginAgain({ mobileNumber: mobileOnlyMember.mobileNumber });
    const mobileOnlyProfileId = await approveTestProfile(mobileOnlyMember);
    const mobileSend = await call(`/interests/preview/${firstProfileId}`, { cookie: mobileOnlyMember.cookie });
    assert.equal(mobileSend.body.data.ownContacts.email, null);
    assert.equal(mobileSend.body.data.ownContacts.mobileNumber, mobileOnlyMember.mobileNumber);
    const mobileInterest = await call('/interests', { method: 'POST', body: { recipientProfileId: firstProfileId, consentProof: mobileSend.body.data.consentProof }, cookie: mobileOnlyMember.cookie, csrf: mobileOnlyMember.csrf });
    assert.equal(mobileInterest.status, 201, `mobile-only member may send interest: ${JSON.stringify(mobileInterest.body)}`);
    const mobileAcceptPreview = await call(`/interests/${mobileInterest.body.data.id}/contact-preview`, { cookie: first.cookie });
    assert.equal((await call(`/interests/${mobileInterest.body.data.id}/accept`, { method: 'POST', body: { consentProof: mobileAcceptPreview.body.data.consentProof }, cookie: first.cookie, csrf: first.csrf })).status, 200);
    assert.equal((await call(`/interests/${mobileInterest.body.data.id}/contact-details`, { cookie: first.cookie })).body.data.mobileNumber, mobileOnlyMember.mobileNumber);
    assert.equal((await call(`/interests/${mobileInterest.body.data.id}/contact-details`, { cookie: mobileLogin.cookie })).body.data.email, first.email);
    const staleSender = await account();
    await approveTestProfile(staleSender);
    const stalePreview = await call(`/interests/preview/${secondProfileId}`, { cookie: staleSender.cookie });
    await db.query('UPDATE users SET email=$2 WHERE email=$1', [staleSender.email, `changed-${randomUUID()}@example.test`]);
    const staleSend = await call('/interests', { method: 'POST', body: { recipientProfileId: secondProfileId, consentProof: stalePreview.body.data.consentProof }, cookie: staleSender.cookie, csrf: staleSender.csrf });
    assert.equal(staleSend.status, 409, 'a preview cannot authorize sharing changed contacts');
    assert.equal((await call('/interests/sent', { cookie: first.cookie })).body.meta.totalItems, 0, 'interest lists are scoped to the signed-in account');
    const declinedSend = await call('/interests', { method: 'POST', body: { recipientProfileId: secondProfileId }, cookie: first.cookie, csrf: first.csrf });
    assert.equal(declinedSend.status, 201);
    assert.equal((await call(`/interests/${declinedSend.body.data.id}/reject`, { method: 'POST', cookie: second.cookie, csrf: second.csrf })).status, 200);
    await db.query('DELETE FROM notifications WHERE "interestId"=$1 AND type=\'INTEREST_RECEIVED\'', [declinedSend.body.data.id]);
    await call('/notifications?filter=all', { cookie: second.cookie });
    assert.equal(Number((await db.query('SELECT count(*) FROM notifications WHERE "interestId"=$1 AND type=\'INTEREST_RECEIVED\'', [declinedSend.body.data.id])).rows[0].count), 0, 'recovery suppresses a received notice after decline');
    assert.equal((await call('/interests', { method: 'POST', body: { recipientProfileId: secondProfileId }, cookie: first.cookie, csrf: first.csrf })).status, 409, 'the declined sender cannot immediately retry');
    const reverseSend = await call('/interests', { method: 'POST', body: { recipientProfileId: firstProfileId }, cookie: second.cookie, csrf: second.csrf });
    assert.equal(reverseSend.status, 201, 'the declining member can initiate in the reverse direction');
    const reverseId = reverseSend.body.data.id;
    assert.equal((await call(`/interests/${reverseId}/withdraw`, { method: 'POST', cookie: second.cookie, csrf: second.csrf })).status, 200);
    const firstWithdrawal = (await db.query('SELECT status, (EXTRACT(EPOCH FROM "withdrawnAt") * 1000)::bigint AS "withdrawnAtMs" FROM interests WHERE id=$1', [reverseId])).rows[0];
    assert.equal(firstWithdrawal.status, 'WITHDRAWN');
    assert.ok(firstWithdrawal.withdrawnAtMs !== null);
    assert.ok(Math.abs(Date.now() - Number(firstWithdrawal.withdrawnAtMs)) < 5000, `withdrawal time is persisted from the database clock (delta ${Date.now() - Number(firstWithdrawal.withdrawnAtMs)} ms)`);
    const duplicateWithdrawal = await call(`/interests/${reverseId}/withdraw`, { method: 'POST', cookie: second.cookie, csrf: second.csrf });
    assert.equal(duplicateWithdrawal.status, 404, 'a duplicate withdrawal cannot change the original deadline');
    const retainedWithdrawalMs = Number((await db.query('SELECT (EXTRACT(EPOCH FROM "withdrawnAt") * 1000)::bigint AS ms FROM interests WHERE id=$1', [reverseId])).rows[0].ms);
    assert.equal(retainedWithdrawalMs, Number(firstWithdrawal.withdrawnAtMs));
    await db.query('DELETE FROM notifications WHERE "interestId"=$1 AND type=\'INTEREST_RECEIVED\'', [reverseId]);
    await call('/notifications?filter=all', { cookie: first.cookie });
    assert.equal(Number((await db.query('SELECT count(*) FROM notifications WHERE "interestId"=$1 AND type=\'INTEREST_RECEIVED\'', [reverseId])).rows[0].count), 0, 'recovery suppresses a received notice after withdrawal');
    const cooldownRetry = await call('/interests', { method: 'POST', body: { recipientProfileId: firstProfileId }, cookie: second.cookie, csrf: second.csrf });
    assert.equal(cooldownRetry.status, 409);
    assert.equal(cooldownRetry.body.code, 'INTEREST_COOLDOWN');
    assert.ok(cooldownRetry.body.resendAvailableAt);
    const crossDeviceRetry = await call('/interests', { method: 'POST', body: { recipientProfileId: firstProfileId }, cookie: secondOtherDevice.cookie, csrf: secondOtherDevice.csrf });
    assert.equal(crossDeviceRetry.status, 409, 'the cooldown applies to a second session for the same account');
    assert.equal(crossDeviceRetry.body.code, 'INTEREST_COOLDOWN');
    assert.equal(crossDeviceRetry.body.resendAvailableAt, cooldownRetry.body.resendAvailableAt, 'every session sees the original UTC deadline');

    const unrelatedRecipient = await account();
    const unrelatedProfileId = await approveTestProfile(unrelatedRecipient);
    const unrelatedPairSend = await call('/interests', { method: 'POST', body: { recipientProfileId: unrelatedProfileId }, cookie: second.cookie, csrf: second.csrf });
    assert.equal(unrelatedPairSend.status, 201, 'a withdrawal cooldown does not block another profile pair');

    const incomingDuringWait = await call('/interests', { method: 'POST', body: { recipientProfileId: secondProfileId }, cookie: first.cookie, csrf: first.csrf });
    assert.equal(incomingDuringWait.status, 201, 'the recipient can initiate during the original sender cooldown');
    const respondPreview = await call(`/interests/preview/${firstProfileId}`, { cookie: second.cookie });
    assert.equal(respondPreview.status, 200);
    assert.equal(respondPreview.body.data.action, 'RESPOND', 'an incoming interest takes priority over cooldown');
    assert.equal((await call(`/interests/${incomingDuringWait.body.data.id}/accept`, { method: 'POST', cookie: second.cookie, csrf: second.csrf })).status, 200);

    const exactWithdrawal = new Date('2026-12-29T10:30:00.000Z');
    const exactDeadline = interestResendAvailableAt(exactWithdrawal);
    assert.equal(exactDeadline.toISOString(), '2027-01-01T10:30:00.000Z');
    assert.equal(isInterestCooldownActive(exactWithdrawal, new Date(exactDeadline.getTime() - 1)), true, 'one millisecond before expiry remains blocked');
    assert.equal(isInterestCooldownActive(exactWithdrawal, exactDeadline), false, 'exact expiry is allowed');
    assert.equal(isInterestCooldownActive(exactWithdrawal, new Date(exactDeadline.getTime() + 1)), false, 'one millisecond after expiry is allowed');

    const boundarySender = await account();
    const boundaryRecipient = await account();
    const boundarySenderProfileId = await approveTestProfile(boundarySender);
    const boundaryRecipientProfileId = await approveTestProfile(boundaryRecipient);
    const boundarySend = await call('/interests', { method: 'POST', body: { recipientProfileId: boundaryRecipientProfileId }, cookie: boundarySender.cookie, csrf: boundarySender.csrf });
    assert.equal(boundarySend.status, 201);
    const boundaryId = boundarySend.body.data.id;
    assert.equal((await call(`/interests/${boundaryId}/withdraw`, { method: 'POST', cookie: boundarySender.cookie, csrf: boundarySender.csrf })).status, 200);
    const nearExpiryDeadline = new Date(Date.now() + 2500);
    const boundaryWithdrawnAtUtc = new Date(nearExpiryDeadline.getTime() - COOLDOWN_MS).toISOString().replace('Z', '');
    await db.query('UPDATE interests SET "withdrawnAt"=$2::timestamp WHERE id=$1', [boundaryId, boundaryWithdrawnAtUtc]);
    const justBeforeExpiry = await call('/interests', { method: 'POST', body: { recipientProfileId: boundaryRecipientProfileId }, cookie: boundarySender.cookie, csrf: boundarySender.csrf });
    assert.equal(justBeforeExpiry.status, 409, 'a send just before the 72-hour deadline is rejected');
    assert.equal(justBeforeExpiry.body.resendAvailableAt, nearExpiryDeadline.toISOString());
    await sleep(Math.max(0, nearExpiryDeadline.getTime() - Date.now() + 75));
    const atOrAfterExpiry = await call('/interests', { method: 'POST', body: { recipientProfileId: boundaryRecipientProfileId }, cookie: boundarySender.cookie, csrf: boundarySender.csrf });
    assert.equal(atOrAfterExpiry.status, 201, 'a send at or after the deadline is allowed');
    const raceRecipient = await account();
    const raceRecipientProfileId = await approveTestProfile(raceRecipient);
    const beforeConflict = await call('/interests', { method: 'POST', body: { recipientProfileId: raceRecipientProfileId }, cookie: first.cookie, csrf: first.csrf });
    assert.equal(beforeConflict.status, 201);
    const raceId = beforeConflict.body.data.id;
    const responseRace = await Promise.all([
      call(`/interests/${raceId}/accept`, { method: 'POST', cookie: raceRecipient.cookie, csrf: raceRecipient.csrf }),
      call(`/interests/${raceId}/withdraw`, { method: 'POST', cookie: first.cookie, csrf: first.csrf }),
    ]);
    assert.equal(responseRace.filter((result) => result.status === 200).length, 1, 'only one concurrent pending transition succeeds');

    const seededTargets = (await db.query('SELECT id FROM profiles WHERE id NOT IN ($1,$2) AND status=\'APPROVED\' AND visibility IN (\'PUBLIC\',\'REGISTERED_USERS\') LIMIT 3', [senderProfileId, recipientProfileId])).rows.map((row) => row.id);
    assert.equal(seededTargets.length, 3);
    for (const targetId of seededTargets.slice(0, 2)) {
      assert.equal((await call('/interests', { method: 'POST', body: { recipientProfileId: targetId }, cookie: interestSender.cookie, csrf: interestSender.csrf })).status, 201);
    }
    const limitResult = await call('/interests', { method: 'POST', body: { recipientProfileId: seededTargets[2] }, cookie: interestSender.cookie, csrf: interestSender.csrf });
    assert.equal(limitResult.status, 409, 'three interests in 24 hours exhaust the pilot limit');
    assert.equal(limitResult.body.code, 'INTEREST_DAILY_LIMIT');
    assert.ok(limitResult.body.resendAvailableAt);

    const visibilitySender = await account();
    const visibilitySenderProfileId = await approveTestProfile(visibilitySender);
    const visibilitySend = await call('/interests', { method: 'POST', body: { recipientProfileId: firstProfileId }, cookie: visibilitySender.cookie, csrf: visibilitySender.csrf });
    assert.equal(visibilitySend.status, 201);
    await db.query('UPDATE profiles SET visibility=\'PRIVATE\' WHERE id=$1', [firstProfileId]);
    const hiddenReceived = await call('/interests/sent', { cookie: visibilitySender.cookie });
    assert.equal(hiddenReceived.body.data[0].unavailable, true, 'revoked visibility hides profile details in the interest list');
    assert.equal((await call(`/interests/${visibilitySend.body.data.id}/withdraw`, { method: 'POST', cookie: visibilitySender.cookie, csrf: visibilitySender.csrf })).status, 200, 'sender can withdraw after recipient visibility is revoked');
    await db.query('UPDATE profiles SET visibility=\'REGISTERED_USERS\' WHERE id=$1', [firstProfileId]);
    const adminLogin=await call('/admin/auth/login',{method:'POST',body:{email:adminEmail,password:adminPassword}});
    assert.equal(adminLogin.status,200);
    const adminSession=adminLogin.cookies.find(item=>item.startsWith('wivah_session='))?.split(';')[0];
    const adminCsrfCookie=adminLogin.cookies.find(item=>item.startsWith('wivah_csrf='))?.split(';')[0];
    assert.ok(adminSession && adminCsrfCookie,JSON.stringify(adminLogin.cookies.map(item=>item.split('=')[0])));
    const csrfResponse=await call('/admin/auth/csrf',{cookie:`${adminSession}; ${adminCsrfCookie}`});
    const rotatedCsrfCookie=csrfResponse.cookies.find(item=>item.startsWith('wivah_csrf='))?.split(';')[0] ?? adminCsrfCookie;
    const adminCookie=`${adminSession}; ${rotatedCsrfCookie}`;
    const adminCsrf=csrfResponse.body.data.csrfToken;
    const ownProfiles = await call('/profiles/me', { cookie: first.cookie });
    const ownProfileId = ownProfiles.body.meta.primaryProfileId;
    const ownerRevision=(await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1',[ownProfileId])).rows[0].id;
    const pendingReviewId=randomUUID();
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,moderation,position) VALUES($1,$2,'READY','PENDING_REVIEW',0)`,[pendingReviewId,publicRevisions.rows[0].publishedRevisionId]);
    const missingReason=await call(`/admin/photos/${pendingReviewId}`,{method:'POST',body:{decision:'REJECTED'},cookie:adminCookie,csrf:adminCsrf});
    assert.equal(missingReason.status,400,JSON.stringify(missingReason.body));
    assert.equal((await call(`/admin/photos/${pendingReviewId}`,{method:'POST',body:{decision:'APPROVED'},cookie:adminCookie,csrf:adminCsrf})).status,201);
    assert.equal((await call(`/admin/photos/${pendingReviewId}`,{method:'POST',body:{decision:'REJECTED',reason:'conflicting retry'},cookie:adminCookie,csrf:adminCsrf})).status,409,'a conflicting final review decision is rejected');
    const adminProfileId=randomUUID();
    const adminRevisionId=randomUUID();
    const selfPhotoId=randomUUID();
    await db.query(`INSERT INTO profiles(id,"createdByUserId",status,visibility,"profileCode","updatedAt") VALUES($1,$2,'APPROVED','PRIVATE',$3,NOW())`,[adminProfileId,adminId,`WV-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`]);
    await db.query(`INSERT INTO profile_revisions(id,"profileId","revisionNumber",status,"displayName","updatedAt") VALUES($1,$2,1,'APPROVED','Admin Test',NOW())`,[adminRevisionId,adminProfileId]);
    await db.query(`UPDATE profiles SET "publishedRevisionId"=$2 WHERE id=$1`,[adminProfileId,adminRevisionId]);
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,moderation,position) VALUES($1,$2,'READY','PENDING_REVIEW',0)`,[selfPhotoId,adminRevisionId]);
    assert.equal((await call(`/admin/photos/${selfPhotoId}`,{method:'POST',body:{decision:'APPROVED'},cookie:adminCookie,csrf:adminCsrf})).status,409,'admins cannot review their own photo');
    const uploadAttempts = await Promise.all(Array.from({length:6}, () => call(`/photos/mine/${ownProfileId}`, {method:'POST',body:{size:128,type:'image/jpeg',guest:false},cookie:first.cookie,csrf:first.csrf})));
    const reservations = uploadAttempts.filter((item) => item.status === 201);
    assert.equal(reservations.length, 5, 'the profile lock must reserve exactly five concurrent slots');
    assert.equal(uploadAttempts.filter((item) => item.status === 409).length, 1);
    const otherProfile = (await call('/profiles/me', {cookie:second.cookie})).body.meta.primaryProfileId;
    assert.equal((await call(`/photos/mine/${ownProfileId}`, {method:'POST',body:{size:128,type:'image/jpeg',guest:false},cookie:second.cookie,csrf:second.csrf})).status, 404, 'owners cannot reserve for another member');
    assert.equal((await call(`/photos/${reservations[0].body.id}/confirm`, {method:'POST',cookie:second.cookie,csrf:second.csrf})).status, 404, 'owners cannot confirm another member upload');
    assert.equal((await call(`/photos/mine/${ownProfileId}/${reservations[0].body.id}`, {method:'POST',body:{action:'remove'},cookie:first.cookie,csrf:first.csrf})).status, 201);
    assert.equal((await call(`/photos/mine/${ownProfileId}`, {method:'POST',body:{size:128,type:'image/gif',guest:false},cookie:first.cookie,csrf:first.csrf})).status, 400, 'unsupported MIME types are rejected');
    const upload = (await call(`/photos/mine/${ownProfileId}`, {method:'POST',body:{size:256,type:'image/jpeg',guest:false},cookie:first.cookie,csrf:first.csrf})).body;
    const jpeg = await sharp({create:{width:64,height:48,channels:3,background:'#987'}}).jpeg().toBuffer();
    const form = new FormData(); form.append('photo',new Blob([jpeg],{type:'image/jpeg'}),'synthetic.jpg');
    const confirmResponse = await fetch(`${base}/photos/${upload.id}/confirm`,{method:'POST',headers:{Origin:webOrigin,Cookie:first.cookie,'X-CSRF-Token':first.csrf},body:form});
    assert.equal(confirmResponse.status,201);
    assert.equal((await call(`/photos/${upload.id}/confirm`,{method:'POST',cookie:first.cookie,csrf:first.csrf})).status,201,'duplicate confirmation is idempotent');
    assert.equal((await db.query('SELECT count(*)::int AS count FROM photo_jobs WHERE "jobKey"=$1',[`process:${upload.id}`])).rows[0].count,1);
    for (let attempt = 0; attempt < 40; attempt++) {
      const current = await call(`/photos/mine/${ownProfileId}`,{cookie:first.cookie});
      const photo = current.body.find((item) => item.id === upload.id);
      if (photo?.processing === 'READY') break;
      await sleep(250);
      if (attempt === 39) assert.fail('durable processing job did not reach READY');
    }
    const job = await db.query('SELECT status,"attemptCount" FROM photo_jobs WHERE "jobKey"=$1',[`process:${upload.id}`]);
    assert.equal(job.rows[0]?.status,'DONE');
    const ownRevision = await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1',[ownProfileId]);
    for (const reservation of reservations.slice(1)) {
      assert.equal((await call(`/photos/mine/${ownProfileId}/${reservation.body.id}`,{method:'POST',body:{action:'remove'},cookie:first.cookie,csrf:first.csrf})).status,201);
    }
    await db.query(`UPDATE profile_revisions SET status='APPROVED' WHERE id=$1`,[ownRevision.rows[0].id]);
    await db.query(`UPDATE profiles SET status='APPROVED',visibility='PUBLIC',"publishedRevisionId"=$2 WHERE id=$1`,[ownProfileId,ownRevision.rows[0].id]);
    assert.equal((await call(`/admin/photos/${upload.id}`,{method:'POST',body:{decision:'APPROVED'},cookie:adminCookie,csrf:adminCsrf})).status,201);
    assert.equal((await call(`/photos/mine/${ownProfileId}/${upload.id}`,{method:'POST',body:{action:'primary'},cookie:first.cookie,csrf:first.csrf})).status,201);
    const replacement = (await call(`/photos/mine/${ownProfileId}`,{method:'POST',body:{size:256,type:'image/jpeg',guest:false},cookie:first.cookie,csrf:first.csrf})).body;
    const replacementJpeg = await sharp({create:{width:64,height:48,channels:3,background:'#725'}}).jpeg().toBuffer();
    const replacementForm = new FormData(); replacementForm.append('photo',new Blob([replacementJpeg],{type:'image/jpeg'}),'replacement.jpg');
    assert.equal((await fetch(`${base}/photos/${replacement.id}/confirm`,{method:'POST',headers:{Origin:webOrigin,Cookie:first.cookie,'X-CSRF-Token':first.csrf},body:replacementForm})).status,201);
    for (let attempt = 0; attempt < 40; attempt++) {
      const current = await call(`/photos/mine/${ownProfileId}`,{cookie:first.cookie});
      if (current.body.find((item) => item.id === replacement.id)?.processing === 'READY') break;
      await sleep(250);
      if (attempt === 39) assert.fail('replacement photo did not reach moderation while preserving the prior approved photo');
    }
    const memberSummaryWhilePending = await call(`/member/profiles/${ownProfileId}/summary`,{cookie:second.cookie});
    assert.deepEqual(memberSummaryWhilePending.body.data.photoIds,[upload.id],'members continue to see the prior approved primary while a replacement is pending');
    assert.equal(memberSummaryWhilePending.body.data.photoIds.includes(replacement.id),false,'a pending replacement is not delivered');
    const publicBeforeFinalRemoval = await call('/profiles/search?category=GROOM&pageSize=20');
    assert.ok(publicBeforeFinalRemoval.body.data.some((item) => item.id === ownProfileId),'the published profile remains public while it has its approved primary');
    assert.equal((await call(`/photos/mine/${ownProfileId}/${upload.id}`,{method:'POST',body:{action:'remove'},cookie:first.cookie,csrf:first.csrf})).status,201);
    const publicAfterFinalRemoval = await call('/profiles/search?category=GROOM&pageSize=20');
    assert.equal(publicAfterFinalRemoval.body.data.some((item) => item.id === ownProfileId),false,'removing the final approved photo excludes the profile from public discovery');
    const removedDuringProcessingId=randomUUID();
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,position) VALUES($1,$2,'PROCESSING',0)`,[removedDuringProcessingId,ownRevision.rows[0].id]);
    await db.query(`INSERT INTO photo_jobs(id,"jobKey",kind,"photoId","nextRunAt") VALUES($1,$2,'PROCESS_PHOTO',$3,NOW()+INTERVAL '1 hour')`,[randomUUID(),`process:${removedDuringProcessingId}`,removedDuringProcessingId]);
    assert.equal((await call(`/photos/mine/${ownProfileId}/${removedDuringProcessingId}`,{method:'POST',body:{action:'remove'},cookie:first.cookie,csrf:first.csrf})).status,201);
    await db.query(`UPDATE photo_jobs SET "nextRunAt"=NOW() WHERE "jobKey"=$1`,[`process:${removedDuringProcessingId}`]);
    for(let attempt=0;attempt<40;attempt++) {
      const state=await db.query('SELECT status FROM photo_jobs WHERE "jobKey"=$1',[`process:${removedDuringProcessingId}`]);
      if(state.rows[0]?.status==='DONE') break;
      await sleep(250);
      if(attempt===39) assert.fail('removed photo job was not safely completed');
    }
    assert.equal((await db.query('SELECT processing FROM member_photos WHERE id=$1',[removedDuringProcessingId])).rows[0].processing,'REMOVED','late processing cannot restore a removed photo');
    const retryPhotoId = randomUUID();
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,position) VALUES($1,$2,'PROCESSING',0)`,[retryPhotoId,ownRevision.rows[0].id]);
    await db.query(`INSERT INTO photo_jobs(id,"jobKey",kind,"photoId",status,"leaseExpiresAt","claimToken") VALUES($1,$2,'PROCESS_PHOTO',$3,'RUNNING',NOW()-INTERVAL '1 second',$4)`,[randomUUID(),`process:${retryPhotoId}`,retryPhotoId,randomUUID()]);
    await mkdir('.private-photos',{recursive:true});
    await writeFile(join('.private-photos',`${retryPhotoId}-source`),Buffer.from('invalid synthetic image'));
    for(let attempt=0;attempt<80;attempt++) {
      const state=await db.query('SELECT status,"attemptCount" FROM photo_jobs WHERE "jobKey"=$1',[`process:${retryPhotoId}`]);
      if(state.rows[0]?.status==='FAILED') { assert.equal(state.rows[0].attemptCount,3); break; }
      await sleep(250);
      if(attempt===79) assert.fail('expired lease was not reclaimed and failed after three processing attempts');
    }
    const expiredPhotoId=randomUUID();
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,position,"createdAt") VALUES($1,$2,'UPLOADING',1,NOW()-INTERVAL '25 hours')`,[expiredPhotoId,ownRevision.rows[0].id]);
    await db.query(`UPDATE photo_jobs SET status='QUEUED',"nextRunAt"=NOW() WHERE "jobKey"='expire-uploads'`);
    for(let attempt=0;attempt<40;attempt++) {
      const state=await db.query('SELECT processing FROM member_photos WHERE id=$1',[expiredPhotoId]);
      const deletion=await db.query('SELECT status FROM photo_jobs WHERE "jobKey"=$1',[`delete-source:${expiredPhotoId}`]);
      if(state.rows[0]?.processing==='EXPIRED'&&deletion.rows[0]?.status==='DONE') break;
      await sleep(250);
      if(attempt===39) assert.fail('daily expiration sweep did not expire and clean an abandoned upload');
    }
    const blockedDeleteId=randomUUID();
    const independentDeleteId=randomUUID();
    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,position) VALUES($1,$3,'EXPIRED',3),($2,$3,'EXPIRED',4)`,[blockedDeleteId,independentDeleteId,ownRevision.rows[0].id]);
    for(const photoId of [blockedDeleteId,independentDeleteId]) await db.query(`INSERT INTO photo_jobs(id,"jobKey",kind,"photoId") VALUES($1,$2,'DELETE_SOURCE',$3)`,[randomUUID(),`delete-source:${photoId}`,photoId]);
    const blockedPath=join('.private-photos',`${blockedDeleteId}-source`);
    await mkdir(blockedPath,{recursive:true}); await writeFile(join(blockedPath,'not-a-file'),Buffer.from('synthetic'));
    for(let attempt=0;attempt<80;attempt++) {
      const blocked=await db.query('SELECT status,"attemptCount" FROM photo_jobs WHERE "jobKey"=$1',[`delete-source:${blockedDeleteId}`]);
      const independent=await db.query('SELECT status FROM photo_jobs WHERE "jobKey"=$1',[`delete-source:${independentDeleteId}`]);
      if(blocked.rows[0]?.status==='QUEUED'&&blocked.rows[0].attemptCount>0&&independent.rows[0]?.status==='DONE') break;
      await sleep(250); if(attempt===79) assert.fail('one failed source deletion blocked an independent cleanup job');
    }
    await rm(blockedPath,{recursive:true,force:true});
    for(let attempt=0;attempt<40;attempt++) {
      const state=await db.query('SELECT status FROM photo_jobs WHERE "jobKey"=$1',[`delete-source:${blockedDeleteId}`]);
      if(state.rows[0]?.status==='DONE') break;
      await sleep(250); if(attempt===39) assert.fail('source deletion did not recover after the transient filesystem failure');
    }
    assert.ok(otherProfile);
    const search = await call('/profiles/search?category=BRIDE&pageSize=1');
    assert.equal(search.status, 200);
    const profileId = search.body.data[0].id;
    const visiblePhoto = await db.query(`SELECT id FROM member_photos WHERE "revisionId"=(SELECT "publishedRevisionId" FROM profiles WHERE id=$1) LIMIT 1`,[profileId]);
    const visiblePhotoId = visiblePhoto.rows[0].id;
    await writeFile(join('.private-photos',`${visiblePhotoId}-thumb`),Buffer.from('synthetic approved thumbnail'));
    const initiallyHidden = await call(`/profiles/${profileId}/public`);
    assert.deepEqual(initiallyHidden.body.data.photoIds,[], 'approved photos without guest consent are hidden from guests');
    await db.query('UPDATE member_photos SET guest=true WHERE id=$1',[visiblePhotoId]);
    const permitted = await call(`/profiles/${profileId}/public`);
    assert.deepEqual(permitted.body.data.photoIds,[visiblePhotoId]);
    assert.equal((await call(`/public/photos/${profileId}/${visiblePhotoId}/thumb`)).status,200);
    await db.query('UPDATE member_photos SET guest=false WHERE id=$1',[visiblePhotoId]);
    assert.equal((await call(`/public/photos/${profileId}/${visiblePhotoId}/thumb`)).status,404, 'guest consent revocation denies new reads');
    await db.query(
      'UPDATE "profile_revisions" SET "heightCm" = 172, "preferredHeightMinCm" = 160, "preferredHeightMaxCm" = 180 WHERE id = (SELECT "publishedRevisionId" FROM "profiles" WHERE id = $1)',
      [profileId],
    );
    const write = { cookie: first.cookie, csrf: first.csrf };
    assert.equal((await call('/shortlists', { method: 'POST', body: { profileId }, ...write })).status, 201);
    assert.equal((await call('/shortlists', { method: 'POST', body: { profileId: ownProfileId }, ...write })).status, 400);
    assert.equal((await call('/shortlists', { method: 'POST', body: { profileId }, ...write })).status, 201);
    const list = await call('/shortlists', { cookie: first.cookie });
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.totalItems, 1);
    assert.equal(list.body.data[0].summary.id, profileId);
    assert.equal('dateOfBirth' in list.body.data[0].summary, false);
    for (const key of ['heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm']) {
      assert.equal(key in list.body.data[0].summary, false, `shortlist summary omits ${key}`);
    }
    const publicSummary = list.body.data[0].summary;
    for (const term of [publicSummary.displayName.slice(0, 4), publicSummary.city.slice(0, 4), publicSummary.profession.slice(0, 4)]) {
      const matching = await call(`/shortlists?search=${encodeURIComponent(`  ${term.toLowerCase()}  `)}`, { cookie: first.cookie });
      assert.equal(matching.status, 200);
      assert.equal(matching.body.meta.totalItems, 1);
      assert.equal(matching.body.data[0].profileId, profileId);
      assert.equal(matching.body.meta.pageSize, 10);
    }
    const noMatch = await call('/shortlists?search=not-a-real-profile-term', { cookie: first.cookie });
    assert.equal(noMatch.body.meta.totalItems, 0);
    assert.deepEqual(noMatch.body.data, []);
    await db.query('INSERT INTO "profile_section_visibilities" (id, "profileId", section, visibility, "updatedAt") VALUES ($1, $2, \'CAREER\', \'REGISTERED_USERS\', NOW()) ON CONFLICT ("profileId", section) DO UPDATE SET visibility = \'REGISTERED_USERS\', "updatedAt" = NOW()', [randomUUID(), profileId]);
    const hiddenProfession = await call(`/shortlists?search=${encodeURIComponent(publicSummary.profession.slice(0, 5))}`, { cookie: first.cookie });
    assert.equal(hiddenProfession.body.meta.totalItems, 0);
    assert.deepEqual(hiddenProfession.body.data, []);
    await db.query('UPDATE "profile_section_visibilities" SET visibility = \'PUBLIC\' WHERE "profileId" = $1 AND section = \'CAREER\'', [profileId]);
    assert.deepEqual((await call(`/shortlists/status?profileIds=${profileId}`, { cookie: first.cookie })).body.data.savedProfileIds, [profileId]);
    assert.equal((await call('/shortlists', { cookie: second.cookie })).body.meta.totalItems, 0);
    assert.deepEqual((await call(`/shortlists/status?profileIds=${profileId}`, { cookie: second.cookie })).body.data.savedProfileIds, []);
    assert.equal((await call(`/shortlists/${profileId}`, { method: 'DELETE', cookie: second.cookie, csrf: second.csrf })).status, 200);
    assert.equal((await call('/shortlists', { cookie: first.cookie })).body.meta.totalItems, 1);
    assert.equal((await call('/shortlists', { method: 'POST', body: { profileId }, cookie: first.cookie })).status, 403);
    assert.equal((await call('/shortlists', { cookie: '' })).status, 401);
    assert.equal((await call('/shortlists', { cookie: first.cookie, origin: 'http://example.test' })).status, 401);
    assert.equal((await call('/shortlists/status?profileIds=bad', { cookie: first.cookie })).status, 400);
    assert.equal((await call('/shortlists', { method: 'POST', body: { profileId: randomUUID() }, ...write })).status, 404);
    const brideProfiles = (await call('/profiles/search?category=BRIDE&pageSize=20')).body.data;
    const groomProfiles = (await call('/profiles/search?category=GROOM&pageSize=20')).body.data;
    const savedProfileIds = [...brideProfiles, ...groomProfiles].slice(0, 11).map((profile) => profile.id);
    for (const savedProfileId of savedProfileIds) assert.equal((await call('/shortlists', { method: 'POST', body: { profileId: savedProfileId }, ...write })).status, 201);
    const firstPage = await call('/shortlists?page=1', { cookie: first.cookie });
    assert.equal(firstPage.body.meta.totalPages, 2);
    assert.equal(firstPage.body.meta.pageSize, 10);
    assert.equal(firstPage.body.data.length, 10);
    const combinedMatches = await call('/shortlists?search=a', { cookie: first.cookie });
    assert.ok(combinedMatches.body.meta.totalItems > 1);
    assert.ok(combinedMatches.body.data.every((entry) => [entry.summary.displayName, entry.summary.city, entry.summary.profession].some((value) => value?.toLowerCase().includes('a'))));
    const secondPage = await call('/shortlists?page=2', { cookie: first.cookie });
    assert.equal(secondPage.body.data.length, 1);
    assert.equal(secondPage.body.meta.totalItems, 11);
    for (const savedProfileId of savedProfileIds.filter((id) => id !== profileId)) assert.equal((await call(`/shortlists/${savedProfileId}`, { method: 'DELETE', ...write })).status, 200);
    await db.query('UPDATE "profiles" SET "visibility" = \'PRIVATE\' WHERE id = $1', [profileId]);
    const unavailable = await call('/shortlists', { cookie: first.cookie });
    assert.equal(unavailable.body.data[0].available, false);
    assert.equal(unavailable.body.data[0].summary, null);
    assert.deepEqual(Object.keys(unavailable.body.data[0]).sort(), ['available', 'createdAt', 'profileId', 'summary']);
    assert.equal((await call('/shortlists', { method: 'POST', body: { profileId }, cookie: second.cookie, csrf: second.csrf })).status, 404);
    await db.query('UPDATE "profiles" SET "visibility" = \'PUBLIC\' WHERE id = $1', [profileId]);
    await db.query('UPDATE "users" SET "status" = \'SUSPENDED\' WHERE id = (SELECT "createdByUserId" FROM "profiles" WHERE id = $1)', [profileId]);
    assert.equal((await call('/shortlists', { cookie: first.cookie })).body.data[0].available, false);
    await db.query('UPDATE "users" SET "status" = \'ACTIVE\' WHERE id = (SELECT "createdByUserId" FROM "profiles" WHERE id = $1)', [profileId]);
    await db.query('UPDATE "profiles" SET "visibility" = \'PUBLIC\' WHERE id = $1', [profileId]);
    assert.equal((await call('/auth/logout', { method: 'POST', ...write })).status, 204);
    const accountEmail = (await db.query('SELECT u.email FROM "users" u JOIN "profiles" p ON p."createdByUserId" = u.id WHERE p.id = $1', [ownProfileId])).rows[0].email;
    assert.ok(accountEmail);
    const relogin = await call('/auth/login', { method: 'POST', body: { email: accountEmail, password } });
    assert.equal(relogin.status, 200, JSON.stringify(relogin.body));
    const reloginSession = relogin.cookies.find((item) => item.startsWith('wivah_session='))?.split(';')[0];
    assert.ok(reloginSession);
    const reloginCsrf = await call('/auth/csrf', { cookie: reloginSession });
    const reloginCsrfCookie = reloginCsrf.cookies.find((item) => item.startsWith('wivah_csrf='))?.split(';')[0];
    const reloginWrite = { cookie: `${reloginSession}; ${reloginCsrfCookie}`, csrf: reloginCsrf.body.data.csrfToken };
    const afterRelogin = await call('/shortlists', { cookie: reloginWrite.cookie });
    assert.equal(afterRelogin.body.meta.totalItems, 1);
    assert.equal(afterRelogin.body.data[0].profileId, profileId);
    assert.equal((await call(`/shortlists/${profileId}`, { method: 'DELETE', ...reloginWrite })).status, 200);
    assert.equal((await call('/shortlists', { cookie: reloginWrite.cookie })).body.meta.totalItems, 0);
    const sessionToken = decodeURIComponent(reloginSession.slice('wivah_session='.length));
    const sessionHash = createHash('sha256').update(sessionToken).digest('hex');
    await db.query('UPDATE "sessions" SET "idleExpiresAt" = NOW() - INTERVAL \'1 minute\' WHERE "secretHash" = $1', [sessionHash]);
    assert.equal((await call('/shortlists', { cookie: reloginWrite.cookie })).status, 401);
    assert.equal((await call('/auth/logout', { method: 'POST', ...reloginWrite })).status, 401);
    assert.equal((await call(`/shortlists/${profileId}`, { method: 'DELETE', ...reloginWrite })).status, 401);
    const interestSessionCookie = interestSender.cookie.split('; ').find((value) => value.startsWith('wivah_session='));
    assert.ok(interestSessionCookie);
    const interestSession = decodeURIComponent(interestSessionCookie.slice('wivah_session='.length));
    const interestSessionHash = createHash('sha256').update(interestSession).digest('hex');
    await db.query('UPDATE "sessions" SET "idleExpiresAt"=NOW()-INTERVAL \'1 minute\' WHERE "secretHash"=$1', [interestSessionHash]);
    assert.equal((await call(`/interests/${interestId}/contact-details`, { cookie: interestSender.cookie })).status, 401, 'expired sessions cannot read contacts');
  } finally {
    child?.kill('SIGTERM');
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
    await admin.end();
  }
});

async function availablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise((resolve) => server.close(resolve));
  return address.port;
}
