import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';

const webOrigin = 'http://127.0.0.1:5173';
const password = 'Example passphrase — blue river';

test('private member shortlist journey', { timeout: 90_000 }, async (t) => {
  const database = new URL(process.env.DATABASE_URL);
  assert.equal(database.hostname, '127.0.0.1');
  assert.equal(database.pathname, '/wivah_dev');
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
    for (const folder of folders.map((entry) => entry.name).sort()) {
      await db.query(await readFile(new URL(`${folder}/migration.sql`, migrations), 'utf8'));
    }
    const seed = spawn(process.execPath, [new URL('../prisma/seed.mjs', import.meta.url).pathname], { env: { ...process.env, DATABASE_URL: database.href, NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let seedOutput = '';
    seed.stdout.on('data', (chunk) => { seedOutput += chunk; });
    seed.stderr.on('data', (chunk) => { seedOutput += chunk; });
    assert.equal((await once(seed, 'exit'))[0], 0, seedOutput);

    const port = await availablePort();
    child = spawn(process.execPath, [new URL('../dist/src/main.js', import.meta.url).pathname], {
      env: { ...process.env, NODE_ENV: 'development', DATABASE_URL: database.href, PORT: String(port), WEB_ORIGIN: webOrigin, LOCAL_PASSWORD_AUTH_ENABLED: 'true', PASSWORD_PILOT_RATE_LIMIT_SECRET: randomBytes(32).toString('hex'), RESEND_API_KEY: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let logs = '';
    child.stdout.on('data', (chunk) => { logs += chunk; });
    child.stderr.on('data', (chunk) => { logs += chunk; });
    const base = `http://127.0.0.1:${port}/api/v1`;
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* wait */ }
      if (i === 49) assert.fail(`API did not start: ${logs}`);
      await sleep(100);
    }

    async function call(path, { method = 'GET', body, cookie = '', csrf = '', origin = webOrigin } = {}) {
      const headers = { Origin: origin };
      if (body) headers['Content-Type'] = 'application/json';
      if (cookie) headers.Cookie = cookie;
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const response = await fetch(`${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
      return { status: response.status, body: await response.json().catch(() => null), cookies: response.headers.getSetCookie() };
    }
    async function account() {
      const email = `shortlist-${randomUUID()}@example.test`;
      const result = await call('/auth/register', { method: 'POST', body: { email, password, signupProfile: { displayName: 'Fictional Pilot', gender: 'MAN', dateOfBirth: '1990-04-12' } } });
      assert.equal(result.status, 201, JSON.stringify(result.body));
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
    const ownProfiles = await call('/profiles/me', { cookie: first.cookie });
    const ownProfileId = ownProfiles.body.meta.primaryProfileId;
    const search = await call('/profiles/search?category=BRIDE&pageSize=1');
    assert.equal(search.status, 200);
    const profileId = search.body.data[0].id;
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
