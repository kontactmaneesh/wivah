import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InterestStatus, Prisma, ProfileStatus, ProfileVisibility, UserStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PublicProfilesService } from '../profiles/public-profiles.service';
import { acquireAdvisoryTransactionLock } from '../database/advisory-lock.util';
import { interestResendAvailableAt, isInterestCooldownActive } from './interest-cooldown';

const PAGE_SIZE = 20;
const DAY_MS = 24 * 60 * 60_000;

function pairLockKey(firstProfileId: string, secondProfileId: string) {
  return `interest-pair:${[firstProfileId, secondProfileId].sort().join(':')}`;
}

@Injectable()
export class InterestsService {
  constructor(private readonly prisma: PrismaService, private readonly profiles: PublicProfilesService) {}

  async preview(userId: string, profileId: string) {
    const { data } = await this.profiles.getMemberSummary(profileId, userId);
    const own = await this.prisma.profile.findFirst({ where: { createdByUserId: userId, status: ProfileStatus.APPROVED }, select: { id: true } });
    if (!own) throw new NotFoundException('Eligible profile unavailable');
    const recipient = await this.prisma.profile.findUnique({ where: { id: profileId }, select: { createdByUserId: true } });
    if (!recipient) throw new NotFoundException('Eligible profile unavailable');
    const { data: senderPreview } = await this.profiles.getMemberSummary(own.id, recipient.createdByUserId);
    const existing = await this.prisma.interest.findFirst({
      where: { OR: [{ senderProfileId: own.id, recipientProfileId: profileId }, { senderProfileId: profileId, recipientProfileId: own.id }], status: { in: ['PENDING', 'ACCEPTED'] } },
      select: { id: true, status: true, senderProfileId: true },
    });
    const latestFromCaller = await this.prisma.interest.findFirst({
      where: { senderProfileId: own.id, recipientProfileId: profileId, status: 'WITHDRAWN' },
      orderBy: { withdrawnAt: 'desc' },
      select: { withdrawnAt: true },
    });
    const resendAvailableAt = latestFromCaller?.withdrawnAt
      ? interestResendAvailableAt(latestFromCaller.withdrawnAt).toISOString()
      : undefined;
    const coolingDown = latestFromCaller?.withdrawnAt && isInterestCooldownActive(latestFromCaller.withdrawnAt, new Date());
    return { data: { profile: data, senderPreview, action: existing ? (existing.senderProfileId === own.id ? 'SENT' : 'RESPOND') : (coolingDown ? 'COOLDOWN' : 'SEND'), interestId: existing?.id, ...(coolingDown && resendAvailableAt ? { resendAvailableAt } : {}) }, meta: {} };
  }

  async send(userId: string, recipientProfileId: string) {
    const own = await this.eligibleOwnerProfile(userId);
    if (own.id === recipientProfileId) throw new BadRequestException('Cannot send interest to own profile');
    await this.profiles.getMemberSummary(recipientProfileId, userId);
    const now = new Date();
    const latest = await this.prisma.interest.findFirst({
      where: { OR: [{ senderProfileId: own.id, recipientProfileId }, { senderProfileId: recipientProfileId, recipientProfileId: own.id }] },
      orderBy: { createdAt: 'desc' },
    });
    if (latest?.status === 'PENDING' || latest?.status === 'ACCEPTED') throw new ConflictException('Interest already exists for this pair');
    if (latest?.status === 'REJECTED' && latest.recipientProfileId !== own.id) throw new ConflictException('Only the member who declined can initiate again');
    if (latest?.status === 'WITHDRAWN' && latest.senderProfileId === own.id && latest.withdrawnAt && isInterestCooldownActive(latest.withdrawnAt, now)) {
      throw new ConflictException({ code: 'INTEREST_COOLDOWN', resendAvailableAt: interestResendAvailableAt(latest.withdrawnAt).toISOString() });
    }
    const recent = await this.prisma.interest.count({ where: { senderProfileId: own.id, createdAt: { gt: new Date(now.getTime() - DAY_MS) } } });
    if (recent >= 3) {
      const oldest = await this.prisma.interest.findFirst({ where: { senderProfileId: own.id, createdAt: { gt: new Date(now.getTime() - DAY_MS) } }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } });
      throw new ConflictException({ code: 'INTEREST_DAILY_LIMIT', resendAvailableAt: new Date(oldest!.createdAt.getTime() + DAY_MS).toISOString() });
    }
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        await acquireAdvisoryTransactionLock(tx, `interest-sender:${own.id}`);
        await acquireAdvisoryTransactionLock(tx, pairLockKey(own.id, recipientProfileId));
        const current = await tx.interest.findFirst({
          where: { OR: [{ senderProfileId: own.id, recipientProfileId }, { senderProfileId: recipientProfileId, recipientProfileId: own.id }] },
          orderBy: { createdAt: 'desc' },
        });
        if (current?.status === 'PENDING' || current?.status === 'ACCEPTED') throw new ConflictException('Interest already exists for this pair');
        if (current?.status === 'REJECTED' && current.recipientProfileId !== own.id) throw new ConflictException('Only the member who declined can initiate again');
        if (current?.status === 'WITHDRAWN' && current.senderProfileId === own.id && current.withdrawnAt && isInterestCooldownActive(current.withdrawnAt, new Date())) {
          throw new ConflictException({ code: 'INTEREST_COOLDOWN', resendAvailableAt: interestResendAvailableAt(current.withdrawnAt).toISOString() });
        }
        const activePeriod = new Date(Date.now() - DAY_MS);
        const recentCount = await tx.interest.count({ where: { senderProfileId: own.id, createdAt: { gt: activePeriod } } });
        if (recentCount >= 3) {
          const first = await tx.interest.findFirst({ where: { senderProfileId: own.id, createdAt: { gt: activePeriod } }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } });
          throw new ConflictException({ code: 'INTEREST_DAILY_LIMIT', resendAvailableAt: new Date(first!.createdAt.getTime() + DAY_MS).toISOString() });
        }
        return tx.interest.create({ data: { senderProfileId: own.id, recipientProfileId } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return { data: { id: created.id, status: created.status }, meta: {} };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) throw new ConflictException('Interest changed concurrently. Refresh and try again.');
      throw error;
    }
  }

  async list(userId: string, direction: 'sent' | 'received', page: number) {
    const own = await this.eligibleOwnerProfile(userId);
    const where = direction === 'sent' ? { senderProfileId: own.id } : { recipientProfileId: own.id };
    const [rows, totalItems, pendingCount] = await this.prisma.$transaction([
      this.prisma.interest.findMany({ where, select: { id: true, senderProfileId: true, recipientProfileId: true, status: true, createdAt: true, withdrawnAt: true }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
      this.prisma.interest.count({ where }),
      this.prisma.interest.count({ where: { recipientProfileId: own.id, status: 'PENDING' } }),
    ]);
    const data = await Promise.all(rows.map(async (row) => {
      const otherId = direction === 'sent' ? row.recipientProfileId : row.senderProfileId;
      try {
        const { data: summary } = await this.profiles.getMemberSummary(otherId, userId);
        const resendAvailableAt = direction === 'sent' && row.status === 'WITHDRAWN' && row.withdrawnAt
          ? interestResendAvailableAt(row.withdrawnAt).toISOString()
          : undefined;
        return { id: row.id, status: row.status, createdAt: row.createdAt, summary, ...(resendAvailableAt ? { resendAvailableAt } : {}) };
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
        return { id: row.id, status: row.status, createdAt: row.createdAt, unavailable: true };
      }
    }));
    return { data, meta: { page, pageSize: PAGE_SIZE, totalItems, totalPages: Math.ceil(totalItems / PAGE_SIZE), pendingReceivedCount: pendingCount } };
  }

  async respond(userId: string, id: string, status: InterestStatus) {
    const own = await this.eligibleOwnerProfile(userId);
    const row = await this.prisma.interest.findUnique({ where: { id } });
    if (!row || (status === 'WITHDRAWN' ? row.senderProfileId !== own.id : row.recipientProfileId !== own.id)) {
      throw new NotFoundException('Pending interest unavailable');
    }
    if (status !== 'WITHDRAWN') await this.profiles.getMemberSummary(row.senderProfileId, userId);
    const updated = await this.prisma.$transaction(async (tx) => {
      await acquireAdvisoryTransactionLock(tx, pairLockKey(row.senderProfileId, row.recipientProfileId));
      const current = await tx.interest.findUnique({ where: { id } });
      if (!current || current.status !== 'PENDING'
        || (status === 'WITHDRAWN' ? current.senderProfileId !== own.id : current.recipientProfileId !== own.id)) {
        throw new NotFoundException('Pending interest unavailable');
      }
      const changed = await tx.$queryRaw<Array<{ withdrawnAtMs: bigint | null }>>(Prisma.sql`
        WITH transition_time AS (
          SELECT CURRENT_TIMESTAMP AT TIME ZONE 'UTC' AS utc_now
        )
        UPDATE "interests" AS interest
        SET "status" = ${status}::"InterestStatus",
            "respondedAt" = transition_time.utc_now,
            "withdrawnAt" = CASE
              WHEN ${status}::"InterestStatus" = 'WITHDRAWN' THEN transition_time.utc_now
              ELSE interest."withdrawnAt"
            END,
            "updatedAt" = transition_time.utc_now
        FROM transition_time
        WHERE interest."id" = ${id} AND interest."status" = 'PENDING'
        RETURNING CASE
          WHEN interest."status" = 'WITHDRAWN'
            THEN (EXTRACT(EPOCH FROM interest."withdrawnAt") * 1000)::bigint
          ELSE NULL
        END AS "withdrawnAtMs"
      `);
      if (changed.length !== 1) throw new ConflictException('Interest has already changed');
      return { withdrawnAtMs: changed[0].withdrawnAtMs };
    });
    return { data: { id, status, ...(status === 'WITHDRAWN' && updated.withdrawnAtMs !== null ? { resendAvailableAt: new Date(Number(updated.withdrawnAtMs) + 72 * 60 * 60_000).toISOString() } : {}) }, meta: {} };
  }

  private async eligibleOwnerProfile(userId: string) {
    const profile = await this.prisma.profile.findFirst({
      where: { createdByUserId: userId, status: ProfileStatus.APPROVED, visibility: { in: [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] }, createdBy: { status: UserStatus.ACTIVE }, publishedRevision: { is: { status: 'APPROVED' } } },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException('Eligible profile unavailable');
    return profile;
  }
}
