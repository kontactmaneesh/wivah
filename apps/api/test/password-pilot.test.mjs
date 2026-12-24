import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { dictionary } from '@zxcvbn-ts/language-common';
import pg from 'pg';

const webOrigin = 'http://127.0.0.1:5173';
const password = 'Example passphrase — blue river';
const profile = { displayName: 'Pilot Example', gender: 'WOMAN', dateOfBirth: '1995-04-12' };
const email = () => `pilot-${randomUUID()}@example.test`;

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
  let child;
  try {
    await db.connect();
    const migrations = new URL('../prisma/migrations/', import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true })).filter((entry) => entry.isDirectory());
    const files = folders.map(({ name: folder }) => folder).sort().map((folder) => new URL(`${folder}/migration.sql`, migrations));
    const pilotMigration = files.find((file) => /local_password_auth/.test(file.pathname));
    assert.match(pilotMigration.pathname, /local_password_auth/);
    for (const file of files.filter((entry) => entry !== pilotMigration)) await db.query(await readFile(file, 'utf8'));

    const legacyId = randomUUID();
    const legacyEmail = email();
    const legacyProfileId = randomUUID();
    await db.query(`INSERT INTO "users" (id,email,"emailVerifiedAt",status,"updatedAt") VALUES ($1,$2,NOW(),'ACTIVE',NOW())`, [legacyId, legacyEmail]);
    await db.query(`INSERT INTO "user_roles" ("userId",role) VALUES ($1,'MEMBER')`, [legacyId]);
    await db.query(`INSERT INTO "profiles" (id,"createdByUserId","updatedAt") VALUES ($1,$2,NOW())`, [legacyProfileId, legacyId]);
    await db.query(`INSERT INTO "profile_revisions" (id,"profileId","revisionNumber","displayName","updatedAt") VALUES ($1,$2,1,'Legacy Example',NOW())`, [randomUUID(), legacyProfileId]);
    const legacySessionId = randomUUID();
    await db.query(`INSERT INTO "sessions" (id,"userId","secretHash","idleExpiresAt","absoluteExpiresAt") VALUES ($1,$2,$3,NOW(),NOW())`, [legacySessionId, legacyId, randomBytes(32).toString('hex')]);
    await db.query(await readFile(pilotMigration, 'utf8'));

    const port = await availablePort();
    child = spawn(process.execPath, ['dist/src/main.js'], {
      env: {
        ...process.env,
        NODE_ENV: 'development',
        DATABASE_URL: database.href,
        PORT: String(port),
        WEB_ORIGIN: webOrigin,
        LOCAL_DEV_OTP_ENABLED: 'true',
        LOCAL_PASSWORD_AUTH_ENABLED: 'true',
        PASSWORD_PILOT_RATE_LIMIT_SECRET: randomBytes(32).toString('hex'),
        PASSWORD_PILOT_REGISTER_PER_IDENTIFIER: '5',
        PASSWORD_PILOT_REGISTER_PER_IP: '20',
        PASSWORD_PILOT_LOGIN_PER_IDENTIFIER: '10',
        PASSWORD_PILOT_LOGIN_PER_IP: '50',
        RESEND_API_KEY: '',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const base = `http://127.0.0.1:${port}/api/v1`;
    const readApiLogs = await waitForApi(base, child);

    async function call(path, { method = 'GET', body, cookies = '', origin = webOrigin, csrf } = {}) {
      const headers = { Origin: origin };
      if (body) headers['Content-Type'] = 'application/json';
      if (cookies) headers.Cookie = cookies;
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const response = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(5_000) });
      return {
        status: response.status, headers: response.headers,
        data: response.status === 204 ? null : await response.json(),
        cookies: Object.fromEntries(response.headers.getSetCookie().map((value) => value.split(';')[0].split('='))),
      };
    }

    const post = (path, body) => call(path, { method: 'POST', body });
    const signup = (contact, fields = profile, pass = password) => post('/auth/register', { ...contact, password: pass, signupProfile: fields });
    let emailContact;
    let emailCookie;
    let profileId;

    await t.test('pilot boundary, supported identifiers, hashes and private drafts', async () => {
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
      const storedEmail = await prisma.user.findUniqueOrThrow({ where: { email: emailContact } });
      const storedMobile = await prisma.user.findUniqueOrThrow({ where: { mobileNumber: '+919000000123' } });
      assert.equal(storedEmail.emailVerifiedAt, null);
      assert.equal(storedMobile.email, null);
      assert.equal(storedMobile.mobileVerifiedAt, null);
      assert.match(storedEmail.passwordHash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
      assert.notEqual(storedEmail.passwordHash, storedMobile.passwordHash);
      assert.equal(await prisma.otpChallenge.count(), 0);
      assert.equal(await prisma.emailDelivery.count(), 0);

      const firstLoad = await call('/profiles/me', { cookies: emailCookie });
      assert.equal(firstLoad.data.meta.passwordPilot, true);
      const draft = firstLoad.data.data[0];
      profileId = draft.id;
      assert.equal(draft.visibility, 'PRIVATE');
      for (const [field, value] of Object.entries(profile)) assert.equal(draft.revision[field], value);
      assert.equal(firstLoad.data.meta.primaryProfileId, profileId);
      assert.equal((await call(`/profiles/${profileId}/public`)).status, 404);
      const other = `wivah_session=${viaMobile.cookies.wivah_session}`;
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
      assert.equal((await post('/auth/otp/request', otp)).status, 202);
      const previous = await post('/auth/otp/verify', { ...otp, code: '000000' });
      assert.equal(previous.status, 200);
      const legacyDraft = await call('/profiles/me', { cookies: `wivah_session=${previous.cookies.wivah_session}` });
      assert.equal(legacyDraft.data.meta.passwordPilot, false);
      assert.equal(legacyDraft.data.data[0].id, legacyProfileId);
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

      const filled = await call(`/profiles/${profileId}/draft`, { method: 'PATCH', body: { maritalStatus: 'NEVER_MARRIED', countryCode: 'IN', city: 'Bengaluru' }, ...proof });
      assert.equal(filled.status, 200);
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
      assert.equal((await call(`/profiles/${profileId}/submit`, { method: 'POST', body: submitBody, ...expiredProof })).status, 401);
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
  } finally {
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
