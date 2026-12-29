import assert from 'node:assert/strict';
import { test } from 'node:test';

test('derived photo read links expire after the configured short TTL', async () => {
  process.env.R2_ACCOUNT_ID = 'synthetic-account';
  process.env.R2_BUCKET = 'synthetic-private-bucket';
  process.env.AWS_ACCESS_KEY_ID = 'synthetic-access-key';
  process.env.AWS_SECRET_ACCESS_KEY = 'synthetic-secret-key';
  const { PhotoStore } = await import('../dist/src/photos/photo-store.js');
  const result = await new PhotoStore().view('00000000-0000-4000-8000-000000000001/thumb');
  const url = new URL(result.url);
  assert.equal(url.searchParams.get('X-Amz-Expires'), '60');
  assert.equal(url.hostname, 'synthetic-private-bucket.synthetic-account.r2.cloudflarestorage.com');
});
