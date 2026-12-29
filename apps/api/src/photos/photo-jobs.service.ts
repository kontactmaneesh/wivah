import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { PhotoStore, prepare } from './photo-store';

type ClaimedJob = { id: string; jobKey: string; kind: string; photoId: string | null; attemptCount: number; claimToken: string };
const leaseMs = 120_000;
const maxAttempts = 3;

@Injectable()
export class PhotoJobsService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private active = false;

  constructor(private readonly db: PrismaService, private readonly store: PhotoStore) {}

  onModuleInit() {
    void this.tick();
    this.timer = setInterval(() => void this.tick(), 5000);
    this.timer.unref();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  private async tick() {
    if (this.active) return;
    this.active = true;
    try {
      for (let batch = 0; batch < 10; batch += 1) {
        const job = await this.claim();
        if (!job) break;
        await this.run(job);
      }
    } catch (error) {
      console.error('Photo job poll failed', error instanceof Error ? error.message : 'unknown');
    } finally { this.active = false; }
  }

  private async claim(): Promise<ClaimedJob | undefined> {
    const id = randomUUID();
    const token = randomUUID();
    const rows = await this.db.$queryRaw<ClaimedJob[]>`
      UPDATE photo_jobs SET status='RUNNING', "claimToken"=${token}::uuid,
        "leaseExpiresAt"=NOW() + (${leaseMs} * INTERVAL '1 millisecond'), "updatedAt"=NOW()
      WHERE id = (SELECT id FROM photo_jobs WHERE
        (status='QUEUED' AND "nextRunAt" <= NOW()) OR
        (status='RUNNING' AND "leaseExpiresAt" <= NOW())
        ORDER BY "nextRunAt", "createdAt" FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id, "jobKey", kind, "photoId", "attemptCount", "claimToken"
    `;
    return rows[0];
  }

  private async run(job: ClaimedJob) {
    try {
      if (job.kind === 'PROCESS_PHOTO') await this.process(job);
      else if (job.kind === 'DELETE_SOURCE') await this.deleteSource(job);
      else if (job.kind === 'EXPIRE_UPLOADS') await this.expireUploads(job);
      else throw new Error('unknown_job_kind');
    } catch (error) {
      await this.fail(job, error instanceof Error ? error.name.slice(0, 90) : 'job_failed');
    }
  }

  private async process(job: ClaimedJob) {
    const photoId = job.photoId!;
    const photo = await this.db.memberPhoto.findFirst({where:{id:photoId,processing:'PROCESSING'},select:{id:true}});
    if (!photo) { await this.finish(job); return; }
    const variants = await prepare(await this.store.read(photoId+'/source'));
    await this.store.put(photoId+'/thumb',variants.thumb);
    await this.store.put(photoId+'/display',variants.display);
    await this.db.$transaction(async tx => {
      const owned = await tx.photoJob.updateMany({where:{id:job.id,status:'RUNNING',claimToken:job.claimToken,leaseExpiresAt:{gt:new Date()}},data:{status:'DONE',claimToken:null,leaseExpiresAt:null,lastError:null}});
      if (!owned.count) return;
      await tx.memberPhoto.updateMany({where:{id:photoId,processing:'PROCESSING'},data:{processing:'READY',moderation:'PENDING_REVIEW'}});
    });
  }

  private async deleteSource(job: ClaimedJob) {
    await this.store.remove(job.photoId!+'/source');
    await this.finish(job);
  }

  private async expireUploads(job: ClaimedJob) {
    await this.db.$transaction(async tx => {
      const stillOwned = await tx.photoJob.findFirst({where:{id:job.id,status:'RUNNING',claimToken:job.claimToken,leaseExpiresAt:{gt:new Date()}},select:{id:true}});
      if (!stillOwned) return;
      await tx.$executeRaw`UPDATE member_photos SET processing='EXPIRED' WHERE processing='UPLOADING' AND "createdAt" <= NOW() - INTERVAL '24 hours'`;
      const expired = await tx.memberPhoto.findMany({where:{processing:'EXPIRED'},select:{id:true}});
      if (expired.length) await tx.photoJob.createMany({data:expired.map(photo=>({jobKey:`delete-source:${photo.id}`,kind:'DELETE_SOURCE',photoId:photo.id})),skipDuplicates:true});
      await tx.photoJob.updateMany({where:{id:job.id,status:'RUNNING',claimToken:job.claimToken},data:{status:'QUEUED',nextRunAt:new Date(Date.now()+86400000),claimToken:null,leaseExpiresAt:null,attemptCount:0,lastError:null}});
    });
  }

  private async finish(job: ClaimedJob) {
    await this.db.photoJob.updateMany({where:{id:job.id,status:'RUNNING',claimToken:job.claimToken},data:{status:'DONE',claimToken:null,leaseExpiresAt:null,lastError:null}});
  }

  private async fail(job: ClaimedJob, category: string) {
    const attempts = job.attemptCount + 1;
    const terminal = job.kind === 'PROCESS_PHOTO' && attempts >= maxAttempts;
    const retryAt = new Date(Date.now() + Math.min(3600000, 1000 * 2 ** attempts));
    await this.db.$transaction(async tx => {
      const update = await tx.photoJob.updateMany({where:{id:job.id,status:'RUNNING',claimToken:job.claimToken},data:{attemptCount:attempts,status:terminal?'FAILED':'QUEUED',nextRunAt:retryAt,claimToken:null,leaseExpiresAt:null,lastError:category}});
      if (update.count && terminal && job.photoId) await tx.memberPhoto.updateMany({where:{id:job.photoId,processing:'PROCESSING'},data:{processing:'FAILED',attempts}});
    });
  }
}
