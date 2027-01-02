import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InterestStatus, Prisma, ProfileStatus, ProfileVisibility, UserStatus } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { PublicProfilesService } from '../profiles/public-profiles.service';
import { acquireAdvisoryTransactionLock } from '../database/advisory-lock.util';
import { interestResendAvailableAt, isInterestCooldownActive } from './interest-cooldown';
import { NotificationsService } from '../notifications/notifications.service';

const PAGE_SIZE = 20;
const DAY_MS = 24 * 60 * 60_000;
const CONTACT_CONSENT_POLICY_VERSION = 'contact-sharing-v1';

function pairLockKey(firstProfileId: string, secondProfileId: string) {
  return `interest-pair:${[firstProfileId, secondProfileId].sort().join(':')}`;
}

@Injectable()
export class InterestsService {
  constructor(private readonly prisma: PrismaService, private readonly profiles: PublicProfilesService, private readonly config: ConfigService, private readonly notifications: NotificationsService) {}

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
    const ownContacts = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, mobileNumber: true } });
    const consentProof = this.createConsentProof({ userId, interestId: '', participantProfileId: own.id, counterpartProfileId: profileId, action: 'SEND', contacts: ownContacts });
    return { data: { profile: data, senderPreview, ownContacts, consentProof, action: existing ? (existing.senderProfileId === own.id ? 'SENT' : 'RESPOND') : (coolingDown ? 'COOLDOWN' : 'SEND'), interestId: existing?.id, ...(coolingDown && resendAvailableAt ? { resendAvailableAt } : {}) }, meta: {} };
  }

  async send(userId: string, recipientProfileId: string, consentProof: string) {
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
        const currentContacts = await tx.user.findUnique({ where: { id: userId }, select: { email: true, mobileNumber: true } });
        this.verifyConsentProof(consentProof, { userId, interestId: '', participantProfileId: own.id, counterpartProfileId: recipientProfileId, action: 'SEND', contacts: currentContacts });
        const created = await tx.interest.create({ data: { senderProfileId: own.id, recipientProfileId } });
        await tx.interestContactConsent.create({ data: { interestId: created.id, participantProfileId: own.id, policyVersion: CONTACT_CONSENT_POLICY_VERSION } });
        return created;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      try {
        const recipientOwner = await this.prisma.profile.findUnique({ where: { id: recipientProfileId }, select: { createdByUserId: true } });
        if (recipientOwner) await this.notifyIfVisible(recipientOwner.createdByUserId, own.id, {
          type: 'INTEREST_RECEIVED', sourceKey: created.id, interestId: created.id,
          profileId: recipientProfileId, occurredAt: created.createdAt,
        });
      } catch { /* Notification lookup failures do not change the committed send. */ }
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
      this.prisma.interest.findMany({ where, select: { id: true, senderProfileId: true, recipientProfileId: true, status: true, createdAt: true, withdrawnAt: true, contactConsents: { select: { participantProfileId: true, policyVersion: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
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
        const counterpartProfileId = direction === 'sent' ? row.recipientProfileId : row.senderProfileId;
        const consented = new Set(row.contactConsents.filter((consent) => consent.policyVersion === CONTACT_CONSENT_POLICY_VERSION).map((consent) => consent.participantProfileId));
        return { id: row.id, status: row.status, createdAt: row.createdAt, summary, ownConsent: consented.has(own.id), counterpartConsent: consented.has(counterpartProfileId), canViewContacts: row.status === 'ACCEPTED' && consented.has(own.id) && consented.has(counterpartProfileId), ...(resendAvailableAt ? { resendAvailableAt } : {}) };
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
        return { id: row.id, status: row.status, createdAt: row.createdAt, unavailable: true };
      }
    }));
    return { data, meta: { page, pageSize: PAGE_SIZE, totalItems, totalPages: Math.ceil(totalItems / PAGE_SIZE), pendingReceivedCount: pendingCount } };
  }

  async notificationEntry(userId: string, id: string) {
    const own = await this.eligibleOwnerProfile(userId);
    const row = await this.prisma.interest.findUnique({
      where: { id },
      select: { id: true, senderProfileId: true, recipientProfileId: true, status: true, createdAt: true,
        withdrawnAt: true, contactConsents: { select: { participantProfileId: true, policyVersion: true } } },
    });
    if (!row || ![row.senderProfileId, row.recipientProfileId].includes(own.id) || !['PENDING', 'ACCEPTED'].includes(row.status)) {
      throw new NotFoundException('Interest unavailable');
    }
    const direction = row.senderProfileId === own.id ? 'sent' : 'received';
    const otherId = direction === 'sent' ? row.recipientProfileId : row.senderProfileId;
    try {
      const { data: summary } = await this.profiles.getMemberSummary(otherId, userId);
      const consented = new Set(row.contactConsents.filter((consent) => consent.policyVersion === CONTACT_CONSENT_POLICY_VERSION).map((consent) => consent.participantProfileId));
      return { data: { id: row.id, status: row.status, createdAt: row.createdAt, summary,
        ownConsent: consented.has(own.id), counterpartConsent: consented.has(otherId),
        canViewContacts: row.status === 'ACCEPTED' && consented.has(own.id) && consented.has(otherId) }, meta: { direction } };
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
      throw new NotFoundException('Interest unavailable');
    }
  }

  async respond(userId: string, id: string, status: InterestStatus, consentProof?: string) {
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
      if (status === 'ACCEPTED') {
        const currentContacts = await tx.user.findUnique({ where: { id: userId }, select: { email: true, mobileNumber: true } });
        this.verifyConsentProof(consentProof ?? '', { userId, interestId: id, participantProfileId: own.id, counterpartProfileId: current.senderProfileId, action: 'ACCEPT', contacts: currentContacts });
      }
      const changed = await tx.$queryRaw<Array<{ withdrawnAtMs: bigint | null; respondedAt: Date }>>(Prisma.sql`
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
        END AS "withdrawnAtMs", interest."respondedAt" AS "respondedAt"
      `);
      if (changed.length !== 1) throw new ConflictException('Interest has already changed');
      if (status === 'ACCEPTED') {
        await tx.interestContactConsent.upsert({
          where: { interestId_participantProfileId: { interestId: id, participantProfileId: own.id } },
          create: { interestId: id, participantProfileId: own.id, policyVersion: CONTACT_CONSENT_POLICY_VERSION },
          update: { grantedAt: new Date(), policyVersion: CONTACT_CONSENT_POLICY_VERSION },
        });
      }
      const accepted = status === 'ACCEPTED'
        ? { senderProfileId: row.senderProfileId, recipientProfileId: row.recipientProfileId, respondedAt: changed[0].respondedAt }
        : null;
      return { withdrawnAtMs: changed[0].withdrawnAtMs, accepted };
    });
    if (status === 'ACCEPTED' && updated.accepted?.respondedAt) {
      try {
        const senderOwner = await this.prisma.profile.findUnique({ where: { id: updated.accepted.senderProfileId }, select: { createdByUserId: true } });
        if (senderOwner) await this.notifyIfVisible(senderOwner.createdByUserId, updated.accepted.recipientProfileId, {
          type: 'INTEREST_ACCEPTED', sourceKey: id, interestId: id,
          profileId: updated.accepted.senderProfileId, occurredAt: updated.accepted.respondedAt,
        });
      } catch { /* Notification lookup failures do not change the committed acceptance. */ }
    }
    return { data: { id, status, ...(status === 'WITHDRAWN' && updated.withdrawnAtMs !== null ? { resendAvailableAt: new Date(Number(updated.withdrawnAtMs) + 72 * 60 * 60_000).toISOString() } : {}) }, meta: {} };
  }

  private async notifyIfVisible(recipientId: string, counterpartProfileId: string, event: {
    type: 'INTEREST_RECEIVED' | 'INTEREST_ACCEPTED'; sourceKey: string; interestId: string;
    profileId: string; occurredAt: Date;
  }) {
    try {
      const recipientProfile = await this.prisma.profile.findFirst({
        where: {
          id: event.profileId, createdByUserId: recipientId,
          status: ProfileStatus.APPROVED,
          visibility: { in: [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] },
          createdBy: { is: { status: UserStatus.ACTIVE } },
          publishedRevision: { is: { status: 'APPROVED' } },
        },
        select: { id: true },
      });
      if (!recipientProfile) return;
      await this.profiles.getMemberSummary(counterpartProfileId, recipientId);
      await this.notifications.deliver({ ...event, recipientId });
    } catch {
      // The interest action is already committed. Inbox recovery retries eligible events later.
    }
  }

  async contactPreview(userId: string, id: string) {
    const own = await this.eligibleOwnerProfile(userId);
    const row = await this.prisma.interest.findUnique({ where: { id } });
    if (!row || ![row.senderProfileId, row.recipientProfileId].includes(own.id) || !['PENDING', 'ACCEPTED'].includes(row.status)) {
      throw new NotFoundException('Interest unavailable');
    }
    const counterpartProfileId = row.senderProfileId === own.id ? row.recipientProfileId : row.senderProfileId;
    await this.profiles.getMemberSummary(counterpartProfileId, userId);
    const ownContacts = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, mobileNumber: true } });
    const action = row.status === 'PENDING' && row.recipientProfileId === own.id ? 'ACCEPT' : 'CONSENT';
    const consentProof = this.createConsentProof({ userId, interestId: id, participantProfileId: own.id, counterpartProfileId, action, contacts: ownContacts });
    return { data: { ownContacts, consentProof, action }, meta: {} };
  }

  async grantLegacyConsent(userId: string, id: string, consentProof: string) {
    await this.prisma.$transaction(async (tx) => {
      const own = await this.eligibleOwnerProfile(userId, tx);
      const row = await tx.interest.findUnique({ where: { id } });
      if (!row || !['PENDING', 'ACCEPTED'].includes(row.status) || ![row.senderProfileId, row.recipientProfileId].includes(own.id)
        || (row.status === 'PENDING' && row.senderProfileId !== own.id)) {
        throw new NotFoundException('Interest unavailable');
      }
      const counterpartProfileId = row.senderProfileId === own.id ? row.recipientProfileId : row.senderProfileId;
      await this.profiles.getMemberSummary(counterpartProfileId, userId, tx);
      const contacts = await tx.user.findUnique({ where: { id: userId }, select: { email: true, mobileNumber: true } });
      this.verifyConsentProof(consentProof, { userId, interestId: id, participantProfileId: own.id, counterpartProfileId, action: 'CONSENT', contacts });
      await tx.interestContactConsent.upsert({
        where: { interestId_participantProfileId: { interestId: id, participantProfileId: own.id } },
        create: { interestId: id, participantProfileId: own.id, policyVersion: CONTACT_CONSENT_POLICY_VERSION },
        update: { grantedAt: new Date(), policyVersion: CONTACT_CONSENT_POLICY_VERSION },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return { data: { id, consented: true }, meta: {} };
  }

  async contactDetails(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const own = await this.eligibleOwnerProfile(userId, tx);
      const row = await tx.interest.findUnique({
        where: { id },
        select: { status: true, senderProfileId: true, recipientProfileId: true, contactConsents: { select: { participantProfileId: true, policyVersion: true } } },
      });
      if (!row || row.status !== 'ACCEPTED' || ![row.senderProfileId, row.recipientProfileId].includes(own.id)) {
        throw new NotFoundException('Contact details unavailable');
      }
      const counterpartProfileId = row.senderProfileId === own.id ? row.recipientProfileId : row.senderProfileId;
      const consented = new Set(row.contactConsents.filter((consent) => consent.policyVersion === CONTACT_CONSENT_POLICY_VERSION).map((consent) => consent.participantProfileId));
      if (!consented.has(own.id) || !consented.has(counterpartProfileId)) throw new NotFoundException('Contact details unavailable');
      await this.profiles.getMemberSummary(counterpartProfileId, userId, tx);
      const counterpart = await tx.profile.findUnique({
        where: { id: counterpartProfileId },
        select: { createdBy: { select: { email: true, mobileNumber: true } } },
      });
      if (!counterpart) throw new NotFoundException('Contact details unavailable');
      return { data: counterpart.createdBy, meta: {} };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  private createConsentProof(input: {
    userId: string;
    interestId: string;
    participantProfileId: string;
    counterpartProfileId: string;
    action: 'SEND' | 'ACCEPT' | 'CONSENT';
    contacts: { email: string | null; mobileNumber: string | null } | null;
  }) {
    const contactVersion = this.sign(`${input.contacts?.email ?? ''}\n${input.contacts?.mobileNumber ?? ''}`);
    const payload = Buffer.from(JSON.stringify({ ...input, contacts: undefined, contactVersion, expiresAt: Date.now() + 5 * 60_000 })).toString('base64url');
    return `${payload}.${this.sign(payload)}`;
  }

  private verifyConsentProof(proof: string, input: Parameters<InterestsService['createConsentProof']>[0]) {
    const [payload, signature, extra] = proof.split('.');
    if (!payload || !signature || extra) throw new ConflictException('Contact preview expired. Review the current details and try again.');
    const expected = this.sign(payload);
    const suppliedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
      throw new ConflictException('Contact preview expired. Review the current details and try again.');
    }
    let decoded: Record<string, unknown>;
    try { decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>; }
    catch { throw new ConflictException('Contact preview expired. Review the current details and try again.'); }
    const contactVersion = this.sign(`${input.contacts?.email ?? ''}\n${input.contacts?.mobileNumber ?? ''}`);
    if (decoded.userId !== input.userId || decoded.interestId !== input.interestId
      || decoded.participantProfileId !== input.participantProfileId || decoded.counterpartProfileId !== input.counterpartProfileId
      || decoded.action !== input.action || decoded.contactVersion !== contactVersion
      || typeof decoded.expiresAt !== 'number' || decoded.expiresAt < Date.now()) {
      throw new ConflictException('Contact preview expired. Review the current details and try again.');
    }
  }

  private sign(value: string) {
    const secret = this.config.get<string>('OTP_HMAC_SECRET');
    if (!secret || Buffer.byteLength(secret) < 32) throw new Error('Contact consent proof key is unavailable');
    return createHmac('sha256', secret).update(value).digest('base64url');
  }

  private async eligibleOwnerProfile(userId: string, client: Prisma.TransactionClient | PrismaService = this.prisma) {
    const profile = await client.profile.findFirst({
      where: { createdByUserId: userId, status: ProfileStatus.APPROVED, visibility: { in: [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] }, createdBy: { status: UserStatus.ACTIVE }, publishedRevision: { is: { status: 'APPROVED' } } },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException('Eligible profile unavailable');
    return profile;
  }
}
