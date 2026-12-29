import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MaritalStatus,
  ProfileGender,
  ProfileRevisionStatus,
  ProfileSectionKey,
  ProfileStatus,
  ProfileVisibility,
  UserStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  GuestProfileCategory,
  PublicProfileSearchDto,
} from './public-profile-search.dto';

const BASIC_INFORMATION = ProfileSectionKey.BASIC_INFORMATION;
const LOCATION = ProfileSectionKey.LOCATION;
const EDUCATION = ProfileSectionKey.EDUCATION;
const CAREER = ProfileSectionKey.CAREER;
const ABOUT_ME = ProfileSectionKey.ABOUT_ME;

const publicProfileSelect = {
  id: true,
  profileCode: true,
  visibility: true,
  createdBy: { select: { status: true } },
  sectionVisibilities: {
    select: { section: true, visibility: true },
  },
  publishedRevision: {
    select: {
      photos: { where: { processing: 'READY', moderation: 'APPROVED' }, select: { id: true, guest: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }] },
      displayName: true,
      gender: true,
      dateOfBirth: true,
      maritalStatus: true,
      city: true,
      countryCode: true,
      highestQualification: true,
      profession: true,
      headline: true,
      aboutMe: true,
    },
  },
} satisfies Prisma.ProfileSelect;

type PublicProfileRecord = Prisma.ProfileGetPayload<{
  select: typeof publicProfileSelect;
}>;

export interface PublicProfileSummary {
  photoIds?: string[];
  id: string;
  profileCode: string;
  visibility: ProfileVisibility;
  displayName: string;
  age: number;
  gender: ProfileGender;
  maritalStatus: MaritalStatus | null;
  city?: string;
  countryCode?: string;
  highestQualification?: string;
  profession?: string;
  headline?: string;
  aboutMe?: string;
}

@Injectable()
export class PublicProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: PublicProfileSearchDto) {
    if (query.minAge !== undefined && query.maxAge !== undefined && query.minAge > query.maxAge) {
      throw new BadRequestException('minAge must be less than or equal to maxAge');
    }

    return this.searchWithVisibility(query, [ProfileVisibility.PUBLIC], false);
  }

  async searchForMember(query: PublicProfileSearchDto, viewerUserId: string) {
    if (query.minAge !== undefined && query.maxAge !== undefined && query.minAge > query.maxAge) {
      throw new BadRequestException('minAge must be less than or equal to maxAge');
    }
    return this.searchWithVisibility(query, [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS], true, viewerUserId);
  }

  private async searchWithVisibility(query: PublicProfileSearchDto, visibility: ProfileVisibility[], memberView: boolean, viewerUserId?: string) {
    const where = this.buildSearchWhere(query, visibility, memberView, viewerUserId);
    const skip = (query.page - 1) * query.pageSize;

    const [records, totalItems] = await this.prisma.$transaction([
      this.prisma.profile.findMany({
        where,
        select: publicProfileSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: query.pageSize,
      }),
      this.prisma.profile.count({ where }),
    ]);

    return {
      data: records.map((record) => this.toPublicSummary(record, memberView)),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / query.pageSize),
      },
    };
  }

  async getPublicSummary(profileId: string, client: Prisma.TransactionClient = this.prisma): Promise<{ data: PublicProfileSummary; meta: Record<string, never> }> {
    return this.getVisibleSummary(profileId, [ProfileVisibility.PUBLIC], false, client);
  }

  async getMemberSummary(profileId: string, viewerUserId: string, client: Prisma.TransactionClient | PrismaService = this.prisma): Promise<{ data: PublicProfileSummary; meta: Record<string, never> }> {
    return this.getVisibleSummary(profileId, [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS], true, client, viewerUserId);
  }

  private async getVisibleSummary(profileId: string, visibility: ProfileVisibility[], memberView: boolean, client: Prisma.TransactionClient | PrismaService, viewerUserId?: string): Promise<{ data: PublicProfileSummary; meta: Record<string, never> }> {
    const profile = await client.profile.findFirst({
      where: {
        ...(viewerUserId ? { createdByUserId: { not: viewerUserId } } : {}),
        id: profileId,
        createdBy: { is: { status: UserStatus.ACTIVE } },
        ...(!memberView ? { publishedRevision: { is: { photos: { some: { processing: 'READY', moderation: 'APPROVED' } } } } } : {}),
        status: ProfileStatus.APPROVED,
        visibility: { in: visibility },
        publishedRevision: {
          is: {
            ...(!memberView ? { photos: { some: { processing: 'READY', moderation: 'APPROVED' } } } : {}),
            status: ProfileRevisionStatus.APPROVED,
            displayName: { not: null },
            gender: { not: null },
            dateOfBirth: { lte: ageCutoff(18) },
          },
        },
        sectionVisibilities: {
          none: { section: BASIC_INFORMATION, visibility: { notIn: memberView ? [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] : [ProfileVisibility.PUBLIC] } },
        },
      },
      select: publicProfileSelect,
    });

    if (!profile) {
      throw new NotFoundException('Public profile not found');
    }

    return { data: this.toPublicSummary(profile, memberView), meta: {} };
  }

  private buildSearchWhere(query: PublicProfileSearchDto, visibility: ProfileVisibility[] = [ProfileVisibility.PUBLIC], memberView = false, viewerUserId?: string): Prisma.ProfileWhereInput {
    const now = new Date();
    const dateOfBirth: Prisma.DateTimeNullableFilter = {
      lte: query.minAge === undefined ? ageCutoff(18, now) : ageCutoff(query.minAge, now),
      ...(query.maxAge === undefined ? {} : { gt: ageCutoff(query.maxAge + 1, now) }),
    };
    const conditions: Prisma.ProfileWhereInput[] = [
      {
        ...(viewerUserId ? { createdByUserId: { not: viewerUserId } } : {}),
        status: ProfileStatus.APPROVED,
        visibility: { in: visibility },
        createdBy: { is: { status: UserStatus.ACTIVE } },
      },
      {
        sectionVisibilities: {
          none: { section: BASIC_INFORMATION, visibility: { notIn: memberView ? [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] : [ProfileVisibility.PUBLIC] } },
        },
      },
      {
        publishedRevision: {
          is: {
            ...(!memberView ? { photos: { some: { processing: 'READY', moderation: 'APPROVED' } } } : {}),
            status: ProfileRevisionStatus.APPROVED,
            displayName: { not: null },
            gender: query.category === GuestProfileCategory.BRIDE ? ProfileGender.WOMAN : ProfileGender.MAN,
            dateOfBirth,
          },
        },
      },
    ];

    if (query.city) {
      conditions.push({
        sectionVisibilities: {
          none: { section: LOCATION, visibility: { not: ProfileVisibility.PUBLIC } },
        },
        publishedRevision: { is: { city: { equals: query.city, mode: 'insensitive' } } },
      });
    }

    if (query.keyword) {
      conditions.push({
        OR: [
          {
          sectionVisibilities: { some: { section: CAREER, visibility: memberView ? { in: [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] } : ProfileVisibility.PUBLIC } },
            publishedRevision: {
              is: { profession: { contains: query.keyword, mode: 'insensitive' } },
            },
          },
          {
            sectionVisibilities: { some: { section: EDUCATION, visibility: memberView ? { in: [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] } : ProfileVisibility.PUBLIC } },
            publishedRevision: {
              is: { highestQualification: { contains: query.keyword, mode: 'insensitive' } },
            },
          },
        ],
      });
    }

    return { AND: conditions };
  }

  private toPublicSummary(profile: PublicProfileRecord, memberView = false): PublicProfileSummary {
    const revision = profile.publishedRevision;
    if (!revision?.displayName || !revision.gender || !revision.dateOfBirth) {
      throw new Error('Published profile is missing required public fields');
    }

    const summary: PublicProfileSummary = {
      id: profile.id,
      profileCode: profile.profileCode,
      visibility: profile.visibility,
      displayName: revision.displayName,
      age: calculateAge(revision.dateOfBirth),
      gender: revision.gender,
      maritalStatus: revision.maritalStatus,
    };

    if (isSectionVisible(profile, LOCATION, memberView)) {
      if (revision.city) summary.city = revision.city;
      if (revision.countryCode) summary.countryCode = revision.countryCode.trim();
    }
    if (isSectionVisible(profile, EDUCATION, memberView) && revision.highestQualification) {
      summary.highestQualification = revision.highestQualification;
    }
    if (isSectionVisible(profile, CAREER, memberView) && revision.profession) {
      summary.profession = revision.profession;
    }
    if (isSectionVisible(profile, ABOUT_ME, memberView)) {
      if (revision.headline) summary.headline = revision.headline;
      if (revision.aboutMe) summary.aboutMe = revision.aboutMe;
    }

    const photoPolicy = profile.sectionVisibilities.find(entry => entry.section === ProfileSectionKey.PHOTOS);
    if (!photoPolicy || isSectionVisible(profile, ProfileSectionKey.PHOTOS, memberView)) {
      summary.photoIds = revision.photos.filter(photo => memberView || photo.guest).map(photo => photo.id);
    }
    return summary;
  }
}

function isSectionVisible(profile: PublicProfileRecord, section: ProfileSectionKey, memberView = false) {
  const override = profile.sectionVisibilities.find((entry) => entry.section === section);
  if (override) return override.visibility === ProfileVisibility.PUBLIC || (memberView && override.visibility === ProfileVisibility.REGISTERED_USERS);

  return section === BASIC_INFORMATION || section === LOCATION || section === ABOUT_ME;
}

function calculateAge(dateOfBirth: Date, today = new Date()) {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const monthDifference = today.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (monthDifference < 0 || (monthDifference === 0 && today.getUTCDate() < dateOfBirth.getUTCDate())) {
    age -= 1;
  }
  return age;
}

function ageCutoff(age: number, today = new Date()) {
  const year = today.getUTCFullYear() - age;
  const month = today.getUTCMonth();
  const day = Math.min(today.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, month, day));
}
