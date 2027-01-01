const SWEEP_PATH = '/api/v1/internal/email-outbox/sweep';
const PREVIEW_API_HOST = /^wivah-api-git-[a-z0-9-]+\.vercel\.app$/;

export default {
  scheduled(_controller, env, context) {
    context.waitUntil(Promise.allSettled([
      dispatchSweep(env),
      observeHeartbeat(env),
    ]).then(([sweep, observation]) => {
      if (sweep.status === 'rejected') console.error('outbox_sweep_failed');
      if (observation.status === 'rejected') console.error('outbox_observer_unavailable');
      else if (observation.value) console.error(observation.value);
    }));
  },
};

export async function dispatchSweep(env, fetchImpl = fetch) {
  const response = await fetchImpl(apiEndpoint(env, SWEEP_PATH), {
    method: 'POST',
    redirect: 'error',
    headers: {
      authorization: `Bearer ${env.EMAIL_OUTBOX_SWEEP_SECRET}`,
      'cache-control': 'no-store',
      accept: 'application/json',
    },
    signal: AbortSignal.timeout(270_000),
  }).catch(() => { throw new Error('Outbox scheduler transport failed'); });
  if (!response.ok) {
    throw new Error(`Outbox scheduler request failed with HTTP ${response.status}`);
  }
}

export async function observeHeartbeat(env, fetchImpl = fetch, now = Date.now()) {
  let response;
  try {
    response = await fetchImpl(apiEndpoint(env, '/api/v1/internal/email-outbox/status'), {
      method: 'GET',
      redirect: 'error',
      headers: {
        authorization: `Bearer ${env.EMAIL_OUTBOX_SWEEP_SECRET}`,
        'cache-control': 'no-store',
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return 'outbox_observer_unavailable';
    return heartbeatAlert(await response.json(), now);
  } catch {
    return 'outbox_observer_unavailable';
  }
}

// Evaluated independently of the scheduled callback so a stopped trigger is observable.
export function heartbeatAlert(snapshot, now = Date.now()) {
  const completed = Date.parse(snapshot?.heartbeat?.lastCompletedAt);
  if (!Number.isFinite(completed) || completed > now || now - completed >= 180_000) {
    return 'outbox_heartbeat_missing';
  }
  const dueAge = snapshot.heartbeat.oldestDueAgeSeconds;
  if (dueAge !== null && (!Number.isFinite(dueAge) || dueAge < 0)) return 'outbox_observer_unavailable';
  if (dueAge !== null && dueAge >= 120) return 'outbox_queue_overdue';
  return null;
}

function apiEndpoint(env, path) {
  let apiOrigin;
  try {
    apiOrigin = new URL(env.API_ORIGIN);
  } catch {
    throw new Error('Outbox scheduler API origin is invalid');
  }
  if (apiOrigin.protocol !== 'https:' || apiOrigin.origin !== env.API_ORIGIN ||
      env.API_ORIGIN !== env.APPROVED_PREVIEW_ORIGIN || !PREVIEW_API_HOST.test(apiOrigin.hostname)) {
    throw new Error('Outbox scheduler API origin is invalid');
  }
  if (typeof env.EMAIL_OUTBOX_SWEEP_SECRET !== 'string' ||
      new TextEncoder().encode(env.EMAIL_OUTBOX_SWEEP_SECRET).byteLength < 32) {
    throw new Error('Outbox scheduler credential is unavailable');
  }
  return new URL(path, apiOrigin);
}
