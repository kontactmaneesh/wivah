import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RecommendationRefreshWorker } from '../dist/src/profiles/recommendation-refresh.worker.js';

test('nightly recommendation refresh claims one database lease and completes', async () => {
  const writes = [];
  let refreshed = 0;
  const prisma = { recommendationRefreshState: {
    updateMany: async (args) => { assert.equal(args.where.id, 'all'); assert.ok(args.where.nextRunAt.lte instanceof Date); return { count: 1 }; },
    update: async (args) => { writes.push(args.data); return {}; },
  } };
  const worker = new RecommendationRefreshWorker(prisma, { refreshNightly: async () => { refreshed++; } });
  assert.equal(await worker.runDueRefresh(new Date('2026-12-29T00:00:00Z')), true);
  assert.equal(refreshed, 1);
  assert.equal(writes[0].attempts, 0);
  assert.equal(writes[0].leaseUntil, null);
  assert.equal(writes[0].nextRunAt.toISOString(), '2026-12-30T00:00:00.000Z');
});

test('another live lease prevents a concurrent refresh', async () => {
  let refreshed = false;
  const worker = new RecommendationRefreshWorker({ recommendationRefreshState: { updateMany: async () => ({ count: 0 }) } }, { refreshNightly: async () => { refreshed = true; } });
  assert.equal(await worker.runDueRefresh(), false);
  assert.equal(refreshed, false);
});

test('failed nightly refresh releases its lease and schedules a retry', async () => {
  const writes = [];
  const worker = new RecommendationRefreshWorker({ recommendationRefreshState: {
    updateMany: async () => ({ count: 1 }),
    update: async (args) => { writes.push(args.data); return {}; },
  } }, { refreshNightly: async () => { throw new Error('fixture failure'); } });
  assert.equal(await worker.runDueRefresh(), false);
  assert.equal(writes[0].leaseUntil, null);
  assert.equal(writes[0].lastError, 'RECOMMENDATION_REFRESH_FAILED');
  assert.ok(writes[0].nextRunAt.getTime() >= Date.now() + 4 * 60_000);
});
