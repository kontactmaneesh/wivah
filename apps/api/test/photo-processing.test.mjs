import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { prepare, limit } from '../dist/src/photos/photo-store.js';

test('photo processing accepts supported image bytes and strips metadata into bounded derivatives', async () => {
  const source = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#936' } })
    .withMetadata({ exif: { IFD0: { Artist: 'Synthetic Test Person' } } }).jpeg().toBuffer();
  const result = await prepare(source);
  const thumb = await sharp(result.thumb).metadata();
  const display = await sharp(result.display).metadata();
  assert.equal(thumb.format, 'webp');
  assert.equal(display.format, 'webp');
  assert.ok(thumb.width <= 480 && thumb.height <= 480);
  assert.ok(display.width <= 1200 && display.height <= 1200);
  assert.equal(thumb.exif, undefined);
  assert.equal(display.exif, undefined);
});

test('photo processing rejects malformed, unsupported, empty and oversized content', async () => {
  await assert.rejects(prepare(Buffer.alloc(0)));
  await assert.rejects(prepare(Buffer.from('not an image')));
  const gif = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } }).gif().toBuffer();
  await assert.rejects(prepare(gif));
  await assert.rejects(prepare(Buffer.alloc(limit + 1)));
});
