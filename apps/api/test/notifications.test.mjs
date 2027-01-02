import assert from 'node:assert/strict';
import test from 'node:test';
import { NotificationsService, reviewType } from '../dist/apps/api/src/notifications/notifications.service.js';

test('review notices allow only registered events and expose template fields', async () => {
  const writes = [];
  const service = new NotificationsService({ notification: { createMany: args => writes.push(args) } });
  assert.equal(reviewType('APPROVED'), 'PROFILE_APPROVED');
  assert.equal(reviewType('CHANGES_REQUESTED'), 'PROFILE_CHANGES_REQUESTED');
  assert.equal(reviewType('REJECTED'), 'PROFILE_REJECTED');
  await service.deliver({ type: 'UNKNOWN' });
  await service.deliver({ type: 'toString' });
  assert.equal(writes.length, 0);
  const event = { recipientId: 'member', type: 'PROFILE_REJECTED', sourceKey: 'decision', profileId: 'profile', revisionId: 'revision' };
  await service.deliver(event);
  assert.deepEqual(writes, [{ data: [event], skipDuplicates: true }]);
});

test('review and interest catch-up share one 50 event recovery budget', async () => {
  const batches = [];
  let rawQuery = 0;
  let interestLimit;
  const reviewEvents = Array.from({ length: 30 }, (_, index) => ({
    recipientId: 'member', type: 'PROFILE_APPROVED', sourceKey: `decision-${index}`,
    profileId: 'profile', revisionId: 'revision', occurredAt: new Date(),
  }));
  const interestLookahead = Array.from({ length: 21 }, (_, index) => ({
    recipientId: 'member', type: 'INTEREST_ACCEPTED', sourceKey: `interest-${index}`,
    profileId: 'profile', revisionId: null, interestId: `interest-${index}`, occurredAt: new Date(),
  }));
  const prisma = {
    notificationRecoveryState: { findUnique: async () => ({ startedAt: new Date(0) }) },
    interestNotificationRecoveryState: { findUnique: async () => ({ startedAt: new Date(0) }) },
    notification: {
      createMany: async args => batches.push(args.data),
      findMany: async () => [],
      count: async () => 0,
    },
    $queryRaw: async (...args) => {
      rawQuery++;
      if (rawQuery === 1) return reviewEvents;
      interestLimit = args.at(-1);
      return interestLookahead;
    },
    $transaction: async operations => Promise.all(operations),
  };
  const service = new NotificationsService(prisma);
  const result = await service.list('member', 'all', 20);
  assert.equal(batches.reduce((total, batch) => total + batch.length, 0), 50);
  assert.equal(batches[0].length, 30);
  assert.equal(batches[1].length, 20);
  assert.equal(interestLimit, 21, 'the second source gets the remaining budget plus one lookahead');
  assert.equal(result.meta.catchUpPending, true);
});
