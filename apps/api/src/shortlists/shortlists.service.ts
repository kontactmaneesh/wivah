import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PublicProfilesService } from '../profiles/public-profiles.service';
import { ShortlistPageDto } from './shortlists.dto';

const SHORTLIST_PAGE_SIZE = 10;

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
    const skip = (query.page - 1) * SHORTLIST_PAGE_SIZE;
    const search = query.search?.trim();
    const where: Prisma.ShortlistWhereInput = { userId };
    if (search) {
      const profileWhere: Prisma.ProfileWhereInput = {
        status: 'APPROVED',
        visibility: 'PUBLIC',
        createdBy: { is: { status: 'ACTIVE' } },
        sectionVisibilities: {
          none: { section: 'BASIC_INFORMATION', visibility: { not: 'PUBLIC' } },
        },
        publishedRevision: { is: { status: 'APPROVED' } },
      };
      where.profile = {
        is: {
          ...profileWhere,
          OR: [
            { publishedRevision: { is: { displayName: { contains: search, mode: 'insensitive' } } } },
            {
              sectionVisibilities: { none: { section: 'LOCATION', visibility: { not: 'PUBLIC' } } },
              publishedRevision: { is: { city: { contains: search, mode: 'insensitive' } } },
            },
            {
              sectionVisibilities: { some: { section: 'CAREER', visibility: 'PUBLIC' } },
              publishedRevision: { is: { profession: { contains: search, mode: 'insensitive' } } },
            },
          ],
        },
      };
    }
    const [rows, totalItems] = await this.prisma.$transaction([
      this.prisma.shortlist.findMany({ where, select: { profileId: true, createdAt: true }, orderBy: [{ createdAt: 'desc' }, { profileId: 'asc' }], skip, take: SHORTLIST_PAGE_SIZE }),
      this.prisma.shortlist.count({ where }),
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
    return { data, meta: { page: query.page, pageSize: SHORTLIST_PAGE_SIZE, totalItems, totalPages: Math.ceil(totalItems / SHORTLIST_PAGE_SIZE) } };
  }

  async status(userId: string, profileIds: string[]) {
    const rows = await this.prisma.shortlist.findMany({ where: { userId, profileId: { in: profileIds } }, select: { profileId: true } });
    return { data: { savedProfileIds: rows.map((row) => row.profileId) }, meta: {} };
  }
}
