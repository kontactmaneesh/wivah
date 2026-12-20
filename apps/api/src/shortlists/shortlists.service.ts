import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PublicProfilesService } from '../profiles/public-profiles.service';
import { ShortlistPageDto } from './shortlists.dto';

@Injectable()
export class ShortlistsService {
  constructor(private readonly prisma: PrismaService, private readonly profiles: PublicProfilesService) {}

  async save(userId: string, profileId: string) {
    await this.prisma.$transaction(async (tx) => {
      const owner = await tx.profile.findUnique({ where: { id: profileId }, select: { createdByUserId: true } });
      if (owner?.createdByUserId === userId) throw new BadRequestException('Cannot save your own profile');
      await this.profiles.getPublicSummary(profileId, tx);
      await tx.shortlist.upsert({
        where: { userId_profileId: { userId, profileId } },
        create: { userId, profileId },
        update: {},
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { data: { profileId, saved: true }, meta: {} };
  }

  async remove(userId: string, profileId: string) {
    await this.prisma.shortlist.deleteMany({ where: { userId, profileId } });
    return { data: { profileId, saved: false }, meta: {} };
  }

  async list(userId: string, query: ShortlistPageDto) {
    const skip = (query.page - 1) * query.pageSize;
    const [rows, totalItems] = await this.prisma.$transaction([
      this.prisma.shortlist.findMany({ where: { userId }, select: { profileId: true, createdAt: true }, orderBy: [{ createdAt: 'desc' }, { profileId: 'asc' }], skip, take: query.pageSize }),
      this.prisma.shortlist.count({ where: { userId } }),
    ]);
    const data = await Promise.all(rows.map(async (row) => {
      try {
        const { data: summary } = await this.profiles.getPublicSummary(row.profileId);
        return { profileId: row.profileId, createdAt: row.createdAt, available: true as const, summary };
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
        return { profileId: row.profileId, createdAt: row.createdAt, available: false as const, summary: null };
      }
    }));
    return { data, meta: { page: query.page, pageSize: query.pageSize, totalItems, totalPages: Math.ceil(totalItems / query.pageSize) } };
  }

  async status(userId: string, profileIds: string[]) {
    const rows = await this.prisma.shortlist.findMany({ where: { userId, profileId: { in: profileIds } }, select: { profileId: true } });
    return { data: { savedProfileIds: rows.map((row) => row.profileId) }, meta: {} };
  }
}
