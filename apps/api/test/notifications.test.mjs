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
