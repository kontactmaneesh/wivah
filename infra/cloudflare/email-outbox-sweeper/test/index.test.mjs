import test from 'node:test';
import assert from 'node:assert/strict';
import scheduler, { dispatchSweep, heartbeatAlert, observeHeartbeat } from '../src/index.mjs';

const secret = 'local-test-scheduler-secret-with-32-bytes-minimum';
const apiOrigin = 'https://wivah-api-git-feature-member-auth-mkumar.vercel.app';
const env = { APPROVED_PREVIEW_ORIGIN: apiOrigin, API_ORIGIN: apiOrigin, EMAIL_OUTBOX_SWEEP_SECRET: secret };

test('scheduled trigger dispatches only the authenticated API sweep endpoint', async () => {
  let request;
  await dispatchSweep(env, async (url, init) => {
    request = { url: String(url), init };
    return new Response(null, { status: 201 });
  });
  assert.equal(request.url, `${apiOrigin}/api/v1/internal/email-outbox/sweep`);
  assert.equal(request.init.method, 'POST');
  assert.equal(request.init.redirect, 'error');
  assert.equal(request.init.headers.authorization, `Bearer ${secret}`);
  assert.equal(request.init.headers['cache-control'], 'no-store');
  assert.equal('body' in request.init, false);
});

test('missing secret and unexpected API origin fail before making a request', async () => {
  let called = false;
  const fetchImpl = async () => { called = true; return new Response(null, { status: 200 }); };
  await assert.rejects(() => dispatchSweep({ ...env, EMAIL_OUTBOX_SWEEP_SECRET: undefined }, fetchImpl), /credential is unavailable/);
  await assert.rejects(() => dispatchSweep({ ...env, API_ORIGIN: 'https://api.wivaah.com' }, fetchImpl), /origin is invalid/);
  await assert.rejects(() => dispatchSweep({ ...env, API_ORIGIN: 'https://wivah-api-git-feature-member-auth.attacker.vercel.app' }, fetchImpl), /origin is invalid/);
  await assert.rejects(() => dispatchSweep({ ...env, API_ORIGIN: 'http://wivah-api-git-feature-member-auth-mkumar.vercel.app' }, fetchImpl), /origin is invalid/);
  assert.equal(called, false);
});

test('non-success API responses fail without reading or logging a response body', async () => {
  const failure = new Response('private response payload', { status: 503 });
  await assert.rejects(() => dispatchSweep(env, async () => failure), /HTTP 503/);
  assert.equal(failure.bodyUsed, false);
});

test('Cloudflare scheduled callback keeps the API request in the event lifetime', async () => {
  let pending;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => String(url).endsWith('/status')
    ? Response.json({ heartbeat: { lastCompletedAt: new Date().toISOString(), oldestDueAgeSeconds: null } })
    : new Response(null, { status: 201 });
  try {
    scheduler.scheduled({}, env, { waitUntil(promise) { pending = promise; } });
    assert.ok(pending instanceof Promise);
    await pending;
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unapproved branches and absent pin fail before bearer transmission', async () => {
  for (const overrides of [
    { APPROVED_PREVIEW_ORIGIN: undefined },
    { API_ORIGIN: 'https://wivah-api-git-another-team.vercel.app' },
    { API_ORIGIN: apiOrigin + '/redirect' },
  ]) {
    await assert.rejects(dispatchSweep({ ...env, ...overrides }, assert.fail), /origin is invalid/);
  }
});

test('transport errors discard sensitive diagnostics', async () => {
  await assert.rejects(dispatchSweep(env, async () => { throw new Error(secret); }),
    { message: 'Outbox scheduler transport failed' });
});

test('independent monitor detects missing completion and overdue work using only aggregate signals', () => {
  const now = Date.now();
  const snapshot = (age, due) => ({ heartbeat: {
    lastStartedAt: new Date(now).toISOString(),
    lastCompletedAt: new Date(now - age).toISOString(), oldestDueAgeSeconds: due,
  } });
  assert.equal(heartbeatAlert({}, now), 'outbox_heartbeat_missing');
  assert.equal(heartbeatAlert(snapshot(180_000, 0), now), 'outbox_heartbeat_missing');
  assert.equal(heartbeatAlert(snapshot(0, 120), now), 'outbox_queue_overdue');
  assert.equal(heartbeatAlert(snapshot(0, null), now), null);
  assert.equal(heartbeatAlert(snapshot(0, 'invalid'), now), 'outbox_observer_unavailable');
});

test('independent observer fetches the protected status endpoint instead of trusting sweep output', async () => {
  const now = Date.now();
  let request;
  const alert = await observeHeartbeat(env, async (url, init) => {
    request = { url: String(url), init };
    return Response.json({ heartbeat: {
      lastCompletedAt: new Date(now - 180_000).toISOString(),
      oldestDueAgeSeconds: 0,
    } });
  }, now);
  assert.equal(request.url, `${apiOrigin}/api/v1/internal/email-outbox/status`);
  assert.equal(request.init.method, 'GET');
  assert.equal(request.init.headers.authorization, `Bearer ${secret}`);
  assert.equal(alert, 'outbox_heartbeat_missing');
  assert.equal(await observeHeartbeat(env, async () => new Response(null, { status: 503 }), now), 'outbox_observer_unavailable');
  assert.equal(await observeHeartbeat(env, async () => { throw new Error(secret); }, now), 'outbox_observer_unavailable');
});
