import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AdminProfileDecisionType, NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly logger = new Logger(NotificationsService.name);

  private async write(events: Prisma.NotificationCreateManyInput[]) {
    for (const event of events) template(event.type);
    if (events.length) {
      await this.prisma.notification.createMany({ data: events, skipDuplicates: true });
    }
  }

  async deliver(event: Prisma.NotificationCreateManyInput) {
    try {
      await this.write([event]);
    } catch {
      this.logger.warn('Notification delivery deferred until inbox refresh');
    }
  }

  async list(recipientId: string, filter: 'all' | 'unread', take: number, cursor?: string) {
    if (!Number.isInteger(take) || take < 1 || take > 50) throw new BadRequestException('Invalid limit');
    const boundary = cursor === undefined ? undefined : await this.cursorBoundary(recipientId, filter, cursor);
    let catchUpPending = false;
    try {
      catchUpPending = await this.recover(recipientId);
    } catch {
      catchUpPending = true;
      this.logger.warn('Notification recovery deferred until next refresh');
    }
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: {
          recipientId, ...(filter === 'unread' && { readAt: null }),
          ...(boundary && { OR: [
            { occurredAt: { lt: boundary.occurredAt } },
            { occurredAt: boundary.occurredAt, id: { lt: boundary.id } },
          ] }),
        },
        select: { id: true, type: true, occurredAt: true, readAt: true },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: take + 1,
      }),
      this.prisma.notification.count({ where: { recipientId, readAt: null } }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const data = items.slice(0, take).map(item => ({ ...item, ...template(item.type) }));
    const last = data.at(-1);
    const nextCursor = items.length > take && last
      ? Buffer.from([filter, last.occurredAt.toISOString(), last.id].join('|')).toString('base64url')
      : null;
    return { data, meta: { unreadCount, nextCursor, catchUpPending } };
  }

  private async cursorBoundary(recipientId: string, filter: string, cursor: string) {
    const invalid = new BadRequestException('Invalid notification cursor');
    if (typeof cursor !== 'string' || cursor.length > 100) throw invalid;
    const raw = Buffer.from(cursor, 'base64url');
    const [scope, time, id, extra] = raw.toString().split('|');
    if (raw.toString('base64url') !== cursor || scope !== filter || extra !== undefined ||
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id ?? '')) throw invalid;
    const row = await this.prisma.notification.findFirst({ where: { recipientId, id }, select: { occurredAt: true, id: true } });
    if (!row || row.occurredAt.toISOString() !== time) throw invalid;
    return row;
  }

  private async recover(recipientId: string) {
    const state = await this.prisma.notificationRecoveryState.findUnique({ where: { id: 1 } });
    if (!state) return false;
    // Bound the missing events before materializing them in Node, even for long histories.
    const events = await this.prisma.$queryRaw<Prisma.NotificationCreateManyInput[]> `
      SELECT p."createdByUserId" AS "recipientId", e.*
      FROM profiles p
      CROSS JOIN LATERAL (
        SELECT d.id::text AS "sourceKey", d."profileId", d."revisionId", d."createdAt" AS "occurredAt",
          CASE d.decision WHEN 'APPROVED' THEN 'PROFILE_APPROVED'
            WHEN 'REJECTED' THEN 'PROFILE_REJECTED'
            WHEN 'CHANGES_REQUESTED' THEN 'PROFILE_CHANGES_REQUESTED' END AS type
        FROM admin_profile_decisions d WHERE d."profileId" = p.id AND d."createdAt" >= ${state.startedAt}
        UNION ALL
        SELECT r.id::text, r."profileId", r.id, r."submittedAt", 'PROFILE_RESUBMITTED'
        FROM profile_revisions r JOIN profile_revisions prior
          ON prior."profileId" = r."profileId" AND prior."revisionNumber" = r."revisionNumber" - 1
        JOIN admin_profile_decisions d ON d."profileId" = prior."profileId" AND d."revisionId" = prior.id
        WHERE r."profileId" = p.id AND r."submittedAt" >= ${state.startedAt} AND d.decision = 'CHANGES_REQUESTED'
      ) e
      WHERE p."createdByUserId" = ${recipientId}::uuid AND e.type IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n."recipientId" = p."createdByUserId"
          AND n.type = e.type::"NotificationType" AND n."sourceKey" = e."sourceKey")
      ORDER BY e."occurredAt" DESC, e."sourceKey" DESC LIMIT 51`;
    await this.write(events.slice(0, 50));
    return events.length > 50;
  }

  async target(recipientId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, recipientId },
      select: { profileId: true, revisionId: true, type: true },
    });
    if (!notification) throw new NotFoundException('Notification not found');
    const profile = await this.prisma.profile.findFirst({
      where: { id: notification.profileId, createdByUserId: recipientId },
      select: { id: true, status: true, revisions: { orderBy: { revisionNumber: 'desc' }, take: 1, select: { id: true } } },
    });
    if (!profile) throw new NotFoundException('Notification not found');
    const { section, status } = registry[notification.type] ?? {};
    if (!section || !profile.revisions.length || ['SUSPENDED', 'ARCHIVED'].includes(profile.status)) {
      throw new NotFoundException('Notification not found');
    }
    const superseded = profile.revisions[0].id !== notification.revisionId || profile.status !== status;
    return { data: { profileId: profile.id, section: superseded ? 'current' : section, superseded }, meta: {} };
  }

  async markRead(recipientId: string, id: string) {
    const result = await this.prisma.notification.updateMany({ where: { id, recipientId, readAt: null }, data: { readAt: new Date() } });
    if (!result.count && !(await this.prisma.notification.findFirst({ where: { id, recipientId }, select: { id: true } }))) throw new NotFoundException('Notification not found');
    return { data: { unreadCount: await this.prisma.notification.count({ where: { recipientId, readAt: null } }) }, meta: {} };
  }

  async markAllRead(recipientId: string) {
    const result = await this.prisma.notification.updateMany({ where: { recipientId, readAt: null }, data: { readAt: new Date() } });
    return { data: { updatedCount: result.count, unreadCount: await this.prisma.notification.count({ where: { recipientId, readAt: null } }) }, meta: {} };
  }
}

const registry = {
  PROFILE_APPROVED: { title: 'Profile approved', summary: 'Your profile was approved.', action: 'View profile', section: 'visibility', status: 'APPROVED' },
  PROFILE_CHANGES_REQUESTED: { title: 'Changes requested', summary: 'Your profile needs an update.', action: 'View feedback', section: 'feedback', status: 'CHANGES_REQUESTED' },
  PROFILE_REJECTED: { title: 'Profile rejected', summary: 'A decision is available in My Profile.', action: 'View decision', section: 'decision', status: 'REJECTED' },
  PROFILE_RESUBMITTED: { title: 'Profile resubmitted', summary: 'Your corrections were sent for review.', action: 'View status', section: 'pending', status: 'PENDING_APPROVAL' },
} satisfies Record<NotificationType, { title: string; summary: string; action: string; section: string; status: string }>;

function template(type: NotificationType) {
  if (!Object.hasOwn(registry, type)) throw new NotFoundException('Notification unavailable');
  const { title, summary, action } = registry[type];
  return { title, summary, action };
}

export function reviewType(decision: AdminProfileDecisionType): NotificationType {
  return {
    APPROVED: NotificationType.PROFILE_APPROVED,
    REJECTED: NotificationType.PROFILE_REJECTED,
    CHANGES_REQUESTED: NotificationType.PROFILE_CHANGES_REQUESTED,
  }[decision];
}
