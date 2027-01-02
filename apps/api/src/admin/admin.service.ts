import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { AdminProfileDecisionType, PasswordAuthOperation, ProfileRevisionStatus, ProfileStatus, ProfileVisibility, SessionMethod, UserRoleName, UserStatus } from '@prisma/client';
import { verify } from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { PasswordRateLimitService } from '../auth/password-rate-limit.service';
import { createSession } from '../auth/session-data';
import type { AdminDecisionDto, AdminProfileQueryDto } from './admin.dto';
import { NotificationsService, reviewType } from '../notifications/notifications.service';

const DUMMY_PASSWORD_HASH = '$argon2id$v=19$m=19456,t=2,p=1$t7VIqZ47bYzOZkySXkL6qQ$/4SGxdiDtlaHujg3kMYkGAyBVtIvZs9y64wuRlwcPkM';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService, private readonly limits: PasswordRateLimitService, private readonly notifications: NotificationsService) {}

  async login(emailValue: string, password: string, client: { requestIp: string; userAgent?: string }) {
    const email = emailValue.trim().toLowerCase();
    await this.limits.consume(PasswordAuthOperation.ADMIN_LOGIN, `admin:${email}`, client.requestIp);
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true, status: true, passwordHash: true, roles: { select: { role: true } } } });
    const hash = user?.passwordHash;
    let matched = false;
    if (hash) matched = await verify(hash, password).catch(() => false);
    else await verify(DUMMY_PASSWORD_HASH, password).catch(() => false);
    if (!matched || !user || user.status !== UserStatus.ACTIVE || !user.roles.some((role) => role.role === UserRoleName.ADMIN)) {
      throw new UnauthorizedException('Could not sign in with those details.');
    }
    return createSession(this.prisma, user.id, SessionMethod.ADMIN_PASSWORD_PILOT, client);
  }

  async queue(query: AdminProfileQueryDto) {
    const where = query.status ? { status: query.status } : { status: ProfileStatus.PENDING_APPROVAL };
    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.profile.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize,
        select: { id: true, status: true, visibility: true, updatedAt: true, createdBy: { select: { id: true, email: true } },
          revisions: { orderBy: { revisionNumber: 'desc' }, take: 2, select: { id: true, revisionNumber: true, status: true, submittedAt: true, displayName: true, city: true, gender: true } } } }),
      this.prisma.profile.count({ where }),
    ]);
    const data = items.map((item) => ({
      ...item,
      isResubmission: item.revisions[0]?.status === ProfileRevisionStatus.PENDING_APPROVAL
        && item.revisions[1]?.status === ProfileRevisionStatus.CHANGES_REQUESTED,
      revisions: item.revisions.slice(0, 1),
    }));
    return { data, meta: { page: query.page, pageSize: query.pageSize, totalItems, totalPages: Math.ceil(totalItems / query.pageSize) } };
  }

  async detail(profileId: string) {
    const profile = await this.prisma.profile.findFirst({ where: { id: profileId, status: ProfileStatus.PENDING_APPROVAL },
      select: {
        id: true,
        status: true,
        createdByUserId: true,
        createdBy: { select: { email: true } },
        revisions: {
          orderBy: { revisionNumber: 'desc' },
          take: 2,
          select: {
            id: true,
            revisionNumber: true,
            status: true,
            submittedAt: true,
            reviewedAt: true,
            displayName: true,
            gender: true,
            genderDescription: true,
            dateOfBirth: true,
            heightCm: true,
            maritalStatus: true,
            maritalStatusDetails: true,
            city: true,
            state: true,
            countryCode: true,
            highestQualification: true,
            profession: true,
            religion: true,
            community: true,
            familyType: true,
            familyValues: true,
            dietPreference: true,
            smoking: true,
            alcohol: true,
            motherTongues: true,

            headline: true,
            aboutMe: true,
          },
        },
        adminDecisions: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            decision: true,
            reason: true,
            createdAt: true,
            actorUserId: true,
            revisionId: true,
            revision: { select: { id: true, revisionNumber: true } },
          },
        },
      } });
    if (!profile) throw new NotFoundException('Pending profile not found');
    const previousRevision = profile.revisions[1];
    const previousDecision = previousRevision
      ? profile.adminDecisions.find((decision) => decision.revisionId === previousRevision.id && decision.decision === AdminProfileDecisionType.CHANGES_REQUESTED) ?? null
      : null;
    const isResubmission = profile.revisions[0]?.status === ProfileRevisionStatus.PENDING_APPROVAL && previousDecision !== null;
    return { data: { ...profile, isResubmission, previousDecision: isResubmission ? previousDecision : null }, meta: {} };
  }

  async decisionHistory(profileId: string) {
    const exists = await this.prisma.profile.findUnique({ where: { id: profileId }, select: { id: true } });
    if (!exists) throw new NotFoundException('Profile not found');
    const decisions = await this.prisma.adminProfileDecision.findMany({ where: { profileId }, orderBy: { createdAt: 'desc' }, select: {
      id: true, decision: true, reason: true, createdAt: true, actor: { select: { email: true } }, revision: { select: { id: true, revisionNumber: true } },
    } });
    return { data: decisions, meta: {} };
  }

  async decide(profileId: string, actorUserId: string, input: AdminDecisionDto) {
    const reason = input.reason?.trim();
    if (input.decision !== AdminProfileDecisionType.APPROVED && !reason) throw new ConflictException('A reason is required for this decision.');
    const { decision, recipientId } = await this.prisma.$transaction(async (tx) => {
      const profile = await tx.profile.findUnique({ where: { id: profileId }, select: { id: true, status: true, createdByUserId: true } });
      if (!profile || profile.status !== ProfileStatus.PENDING_APPROVAL) throw new ConflictException('This profile is no longer pending review. Refresh the queue.');
      if (profile.createdByUserId === actorUserId) throw new ForbiddenException('You cannot review your own profile.');
      const revision = await tx.profileRevision.findFirst({ where: { id: input.revisionId, profileId, status: ProfileRevisionStatus.PENDING_APPROVAL } });
      if (!revision) throw new ConflictException('This submitted revision is no longer current. Refresh the queue.');
      const status = input.decision;
      const profileStatus = status === AdminProfileDecisionType.APPROVED ? ProfileStatus.APPROVED : status === AdminProfileDecisionType.REJECTED ? ProfileStatus.REJECTED : ProfileStatus.CHANGES_REQUESTED;
      const revisionUpdate = await tx.profileRevision.updateMany({ where: { id: revision.id, profileId, status: ProfileRevisionStatus.PENDING_APPROVAL }, data: { status: profileStatus, reviewedAt: new Date() } });
      if (revisionUpdate.count !== 1) throw new ConflictException('This submitted revision is no longer current. Refresh the queue.');
      const profileUpdate = await tx.profile.updateMany({ where: { id: profileId, status: ProfileStatus.PENDING_APPROVAL }, data: {
        status: profileStatus,
        visibility: status === AdminProfileDecisionType.APPROVED ? ProfileVisibility.REGISTERED_USERS : ProfileVisibility.PRIVATE,
        publishedRevisionId: status === AdminProfileDecisionType.APPROVED ? revision.id : null,
      } });
      if (profileUpdate.count !== 1) throw new ConflictException('This profile is no longer pending review. Refresh the queue.');
      await tx.recommendationGeneration.update({ where: { id: 'all' }, data: { generation: { increment: 1 } } });
      await tx.recommendationSnapshot.deleteMany();
      const decision = await tx.adminProfileDecision.create({ data: { profileId, revisionId: revision.id, actorUserId, decision: status, reason: reason || null } });
      return { decision, recipientId: profile.createdByUserId };
    });
    await this.notifications.deliver({
      recipientId, type: reviewType(decision.decision), sourceKey: decision.id,
      profileId, revisionId: decision.revisionId, occurredAt: decision.createdAt,
    });
    return { data: decision, meta: {} };
  }

  async ownerDecision(userId: string, profileId: string) {
    const profile = await this.prisma.profile.findFirst({ where: { id: profileId, createdByUserId: userId }, select: { id: true, status: true, visibility: true, publishedRevisionId: true, adminDecisions: { orderBy: { createdAt: 'desc' }, take: 1, select: { decision: true, reason: true, createdAt: true } } } });
    if (!profile) throw new NotFoundException('Profile not found');
    return { data: profile, meta: {} };
  }
}
