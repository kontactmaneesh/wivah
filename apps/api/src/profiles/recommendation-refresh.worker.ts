import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { RecommendationsService } from './recommendations.service';

const DAY_MS = 24 * 60 * 60_000;
const LEASE_MS = 30 * 60_000;
const RETRY_MS = 5 * 60_000;

@Injectable()
export class RecommendationRefreshWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RecommendationRefreshWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly recommendations: RecommendationsService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.runDueRefresh(), 60_000);
    this.timer.unref?.();
    void this.runDueRefresh();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async runDueRefresh(now = new Date()) {
    if (this.running) return false;
    this.running = true;
    try {
      const claim = await this.prisma.recommendationRefreshState.updateMany({
        where: { id: 'all', nextRunAt: { lte: now }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] },
        data: { leaseUntil: new Date(now.getTime() + LEASE_MS), lastStartedAt: now, attempts: { increment: 1 }, lastError: null },
      });
      if (claim.count !== 1) return false;
      try {
        await this.recommendations.refreshNightly();
        await this.prisma.recommendationRefreshState.update({ where: { id: 'all' }, data: { nextRunAt: new Date(now.getTime() + DAY_MS), leaseUntil: null, lastCompletedAt: new Date(), attempts: 0, lastError: null } });
        return true;
      } catch {
        await this.prisma.recommendationRefreshState.update({ where: { id: 'all' }, data: { nextRunAt: new Date(Date.now() + RETRY_MS), leaseUntil: null, lastError: 'RECOMMENDATION_REFRESH_FAILED' } });
        this.logger.error('Nightly recommendation refresh failed; it will retry after five minutes.');
        return false;
      }
    } finally {
      this.running = false;
    }
  }
}
