import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const sharp = require('sharp') as typeof import('sharp').default;

export const limit = 5_000_000;
export const formats = ['image/jpeg', 'image/png', 'image/webp'];

export async function prepare(bytes: Buffer) {
  if (!bytes.length || bytes.length > limit) throw new BadRequestException('Choose a photo up to 5 MB.');
  const image = sharp(bytes, { limitInputPixels: 32000000, failOn: 'warning' });
  const meta = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages ?? 1) > 1) {
    throw new BadRequestException('Choose a still JPEG, PNG or WebP image.');
  }
  const resize = (size: number) => image.clone().rotate().resize(size, size, {
    fit: 'inside', withoutEnlargement: true,
  }).webp({ quality: 82 }).toBuffer();
  return { thumb: await resize(480), display: await resize(1200) };
}

@Injectable()
export class PhotoStore {
  private readonly bucket = process.env.R2_BUCKET;
  private readonly dir = join(process.cwd(), '.private-photos');
  private readonly client = this.bucket && process.env.R2_ACCOUNT_ID ? new S3Client({
    region: 'auto', endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    requestChecksumCalculation: 'WHEN_REQUIRED',
  }) : undefined;

  private local() {
    if (this.bucket || process.env.NODE_ENV !== 'development') throw new ServiceUnavailableException('Private storage unavailable');
  }

  async upload(id: string, size: number, type: string) {
    if (!this.client) { this.local(); return null; }
    return getSignedUrl(this.client, new PutObjectCommand({
      Bucket: this.bucket, Key: id + '/source', ContentLength: size, ContentType: type,
      IfNoneMatch: '*',
    }), { expiresIn: 300, signableHeaders: new Set(['content-length','content-type','if-none-match']) });
  }

  async put(key: string, bytes: Buffer) {
    if (this.client) {
      await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: bytes, ContentType: 'image/webp' }));
      return;
    }
    this.local();
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    await writeFile(join(this.dir, key.replace('/', '-')), bytes, { mode: 0o600, flag: key.endsWith('/source') ? 'wx' : 'w' });
  }

  async read(key: string) {
    if (!this.client) {
      this.local();
      return readFile(join(this.dir, key.replace('/', '-')));
    }
    const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!result.Body || !result.ContentLength || result.ContentLength > limit) {
      if (result.Body && 'destroy' in result.Body) result.Body.destroy();
      throw new BadRequestException();
    }
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async sourceExists(id: string) {
    if (!this.client) { this.local(); try { const bytes = await readFile(join(this.dir, id.replace('/', '-') + '-source')); return bytes.length > 0 && bytes.length <= limit; } catch { return false; } }
    try {
      const result = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: id + '/source' }));
      return Number.isInteger(result.ContentLength) && result.ContentLength! > 0 && result.ContentLength! <= limit;
    } catch { return false; }
  }

  async view(key: string) {
    if (this.client) {
      const url = await getSignedUrl(this.client, new GetObjectCommand({
        Bucket: this.bucket, Key: key, ResponseCacheControl: 'private, no-store',
      }), { expiresIn: 60 });
      return { url };
    }
    return { url: 'data:image/webp;base64,' + (await this.read(key)).toString('base64') };
  }

  async remove(key: string) {
    if (this.client) await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    else { this.local(); await rm(join(this.dir, key.replace('/', '-')), { force: true }); }
  }
}
