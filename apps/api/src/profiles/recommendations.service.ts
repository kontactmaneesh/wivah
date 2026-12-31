import { Injectable } from '@nestjs/common';
import { ProfileRevisionStatus, ProfileSectionKey, ProfileStatus, ProfileVisibility, UserStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PublicProfilesService } from './public-profiles.service';
import { calculatePreferenceScore, meetsRequiredPreferences, type MatchFacts, type PreferenceRecord } from './recommendation-scoring';
import { RecommendationsPageDto } from './recommendations.dto';

const VIEW_SUPPRESSION_MS = 30 * 24 * 60 * 60_000;
const SNAPSHOT_MAX_AGE_MS = 15 * 60_000;
const eligibleProfileWhere: Prisma.ProfileWhereInput = {
  status: ProfileStatus.APPROVED,
  visibility: { in: [ProfileVisibility.PUBLIC, ProfileVisibility.REGISTERED_USERS] },
  createdBy: { is: { status: UserStatus.ACTIVE } },
  publishedRevision: { is: { status: ProfileRevisionStatus.APPROVED } },
  sectionVisibilities: { none: { section: ProfileSectionKey.BASIC_INFORMATION, visibility: ProfileVisibility.PRIVATE } },
};

const profileSelect = {
  id: true,
  createdByUserId: true,
  createdAt: true,
  visibility: true,
  sectionVisibilities: { select: { section: true, visibility: true } },
  partnerPreferences: { select: { version: true, values: true, modes: true, lookingFor: true, lookingForConfirmedAt: true } },
  publishedRevision: {
    select: {
      id: true,
      status: true,
      reviewedAt: true,
      gender: true,
      dateOfBirth: true,
      countryCode: true,
      state: true,
      city: true,
      religion: true,
      community: true,
      motherTongues: true,
      highestQualification: true,
      profession: true,
      familyType: true,
      familyValues: true,
      dietPreference: true,
      smoking: true,
      alcohol: true,
      heightCm: true,
    },
  },
  adminDecisions: {
    where: { decision: 'APPROVED' },
    orderBy: { createdAt: 'asc' },
    take: 1,
    select: { createdAt: true },
  },
} satisfies Prisma.ProfileSelect;

type RecommendationProfile = Prisma.ProfileGetPayload<{ select: typeof profileSelect }>;
type SnapshotEntry = {
  profileId: string;
  publishedRevisionId: string;
  preferenceVersion: number;
  visibilitySignature: string;
  preferenceAlignment: Pick<ReturnType<typeof calculatePreferenceScore>, 'score' | 'compared' | 'configured' | 'coveragePercent' | 'limitedInformation' | 'reasons'>;
  sortScore: number | null;
  coverage: number;
};
type SnapshotPayload = { viewerVisibilitySignature: string; entries: SnapshotEntry[] };

@Injectable()
export class RecommendationsService {
  constructor(private readonly prisma: PrismaService, private readonly profiles: PublicProfilesService) {}

  async list(userId: string, page: RecommendationsPageDto) {
    const now = new Date();
    const viewer = await this.findViewer(userId);
    if (!viewer?.partnerPreferences || !viewer.partnerPreferences.lookingFor || !viewer.partnerPreferences.lookingForConfirmedAt || !hasActivePreferences(viewer.partnerPreferences.values, viewer.partnerPreferences.modes)) {
      return { data: [], meta: { page: page.page, pageSize: page.pageSize, totalItems: 0, totalPages: 0 } };
    }

    const profiles = await this.prisma.profile.findMany({ where: eligibleProfileWhere, select: profileSelect });
    const candidates = profiles.filter((candidate) => candidate.createdByUserId !== viewer.createdByUserId
      && candidate.id !== viewer.id
      && candidate.partnerPreferences !== null
      && Boolean(candidate.partnerPreferences.lookingFor && candidate.partnerPreferences.lookingForConfirmedAt)
      && hasActivePreferences(candidate.partnerPreferences.values, candidate.partnerPreferences.modes));
    const candidateIds = candidates.map(({ id }) => id);
    if (!candidateIds.length) return { data: [], meta: { page: page.page, pageSize: page.pageSize, totalItems: 0, totalPages: 0 } };

    const cutoff = new Date(now.getTime() - VIEW_SUPPRESSION_MS);
    await this.prisma.profileView.deleteMany({ where: { viewerProfileId: viewer.id, viewedAt: { lte: cutoff } } });
    const [shortlists, interests, views] = await this.prisma.$transaction([
      this.prisma.shortlist.findMany({ where: { userId, profileId: { in: candidateIds } }, select: { profileId: true } }),
      this.prisma.interest.findMany({
        where: { status: { in: ['PENDING', 'ACCEPTED'] }, OR: [
          { senderProfileId: viewer.id, recipientProfileId: { in: candidateIds } },
          { recipientProfileId: viewer.id, senderProfileId: { in: candidateIds } },
        ] },
        select: { senderProfileId: true, recipientProfileId: true },
      }),
      this.prisma.profileView.findMany({ where: { viewerProfileId: viewer.id, subjectProfileId: { in: candidateIds }, viewedAt: { gt: cutoff } }, select: { subjectProfileId: true } }),
    ]);
    const excluded = new Set([
      ...shortlists.map(({ profileId }) => profileId),
      ...interests.map((interest) => interest.senderProfileId === viewer.id ? interest.recipientProfileId : interest.senderProfileId),
      ...views.map(({ subjectProfileId }) => subjectProfileId),
    ]);

    const viewerPrefs = viewer.partnerPreferences;
    const viewerFacts = facts(viewer);
    const viewerVisible = visibleSections(viewer);
    const generation = await this.prisma.recommendationGeneration.findUnique({ where: { id: 'all' } });
    const cached = generation ? await this.prisma.recommendationSnapshot.findUnique({ where: { viewerProfileId: viewer.id } }) : null;
    const viewerVisibilitySignature = visibilitySignature(viewer);
    const snapshot = cached && cached.expiresAt > now && cached.preferenceVersion === viewerPrefs.version
      && cached.publishedRevisionId === viewer.publishedRevision?.id && cached.dataGeneration === generation?.generation
      ? parseSnapshot(cached.results) : null;
    const cachedEntries = snapshot?.viewerVisibilitySignature === viewerVisibilitySignature ? snapshot.entries : null;
    const candidateById = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    const categoryForGender = (gender: string | null | undefined) => gender === 'WOMAN' ? 'BRIDE' : gender === 'MAN' ? 'GROOM' : null;
    const passesRequired = (candidate: RecommendationProfile) => {
      if (viewerPrefs.lookingFor !== categoryForGender(candidate.publishedRevision?.gender)
        || candidate.partnerPreferences?.lookingFor !== categoryForGender(viewer.publishedRevision?.gender)) return false;
      const reverse = meetsRequiredPreferences({
        preferences: asRecord(candidate.partnerPreferences!.values),
        modes: asRecord(candidate.partnerPreferences!.modes),
        candidate: viewerFacts,
        candidateVisibleSections: viewerVisible,
        now,
      });
      if (!reverse) return false;
      return meetsRequiredPreferences({
        preferences: asRecord(viewerPrefs.values),
        modes: asRecord(viewerPrefs.modes),
        candidate: facts(candidate),
        candidateVisibleSections: visibleSections(candidate),
        now,
      });
    };
    const cachedById = new Map((cachedEntries ?? []).map((entry) => [entry.profileId, entry]));
    let snapshotDirty = !cachedEntries;
    const ranked: Array<{ candidate: RecommendationProfile; result: ReturnType<typeof calculatePreferenceScore> }> = [];
    for (const candidate of candidates) {
      const currentEntry = cachedById.get(candidate.id);
      if (!currentEntry) snapshotDirty = true;
      if (excluded.has(candidate.id) || !candidate.publishedRevision || !passesRequired(candidate)) {
        if (currentEntry) snapshotDirty = true;
        continue;
      }
      const candidateSignature = visibilitySignature(candidate);
      const currentFingerprint = {
        publishedRevisionId: candidate.publishedRevision.id,
        preferenceVersion: candidate.partnerPreferences!.version,
        visibilitySignature: candidateSignature,
      };
      const resolved = resolveSnapshotScore(currentEntry, currentFingerprint, () => calculatePreferenceScore({
          preferences: asRecord(viewerPrefs.values), modes: asRecord(viewerPrefs.modes), candidate: facts(candidate),
          candidateVisibleSections: visibleSections(candidate), publishedAt: publicationTime(candidate), now,
        }));
      const result = resolved.result;
      if (!resolved.reused) snapshotDirty = true;
      if (!result.excluded) ranked.push({ candidate, result });
    }
    if (cachedEntries && ranked.length !== cachedEntries.length) snapshotDirty = true;

    const summaries = await Promise.all(ranked.map(async ({ candidate, result }) => {
      try {
        const { data: profile } = await this.profiles.getMemberSummary(candidate.id, userId);
        return { profile, candidate, preferenceAlignment: {
          score: result.score,
          compared: result.compared,
          configured: result.configured,
          coveragePercent: result.coveragePercent,
          limitedInformation: result.limitedInformation,
          reasons: result.reasons,
        }, sortScore: result.unroundedScore, coverage: result.configured ? result.compared / result.configured : 0 };
      } catch (error) {
        if (error instanceof Error && error.name === 'NotFoundException') return null;
        throw error;
      }
    }));
    const available = summaries.filter((row): row is NonNullable<typeof row> => row !== null).sort((left, right) => {
      if (left.sortScore === null && right.sortScore !== null) return 1;
      if (left.sortScore !== null && right.sortScore === null) return -1;
      if (left.sortScore !== null && right.sortScore !== null && left.sortScore !== right.sortScore) return right.sortScore - left.sortScore;
      if (left.coverage !== right.coverage) return right.coverage - left.coverage;
      return left.profile.id.localeCompare(right.profile.id);
    });
    const totalItems = available.length;
    if (snapshotDirty && generation && viewerPrefs) {
      const entries = available.map(({ profile, candidate, preferenceAlignment, sortScore, coverage }) => ({
        profileId: profile.id, publishedRevisionId: candidate.publishedRevision!.id,
        preferenceVersion: candidate.partnerPreferences!.version, visibilitySignature: visibilitySignature(candidate),
        preferenceAlignment, sortScore, coverage,
      }));
      await this.saveSnapshot(viewer.id, viewerPrefs.version, viewer.publishedRevision!.id, generation.generation, viewerVisibilitySignature, entries, available.map(({ candidate }) => publicationTime(candidate)), now);
    }
    const start = (page.page - 1) * page.pageSize;
    const data = available.slice(start, start + page.pageSize).map(({ profile, preferenceAlignment }) => ({ profile, preferenceAlignment }));
    return { data, meta: { page: page.page, pageSize: page.pageSize, totalItems, totalPages: Math.ceil(totalItems / page.pageSize) } };
  }

  async refreshNightly() {
    const viewers = await this.prisma.profile.findMany({
      where: { ...eligibleProfileWhere, partnerPreferences: { isNot: null } },
      orderBy: { id: 'asc' }, select: { id: true, createdByUserId: true },
    });
    for (let offset = 0; offset < viewers.length; offset += 50) {
      for (const viewer of viewers.slice(offset, offset + 50)) {
        await this.list(viewer.createdByUserId, { page: 1, pageSize: 100 });
      }
    }
  }

  private async saveSnapshot(viewerProfileId: string, preferenceVersion: number, publishedRevisionId: string, dataGeneration: number, viewerVisibilitySignature: string, entries: SnapshotEntry[], publicationTimes: Date[], now: Date) {
    const nextFreshnessBoundary = publicationTimes.flatMap((publishedAt) => [1, 2, 3].map((days) => publishedAt.getTime() + days * 24 * 60 * 60_000)).filter((time) => time > now.getTime()).reduce((minimum, time) => Math.min(minimum, time), now.getTime() + SNAPSHOT_MAX_AGE_MS);
    const expiresAt = new Date(Math.min(now.getTime() + SNAPSHOT_MAX_AGE_MS, nextFreshnessBoundary));
    await this.prisma.$transaction(async (tx) => {
      const [currentGeneration, currentViewer] = await Promise.all([
        tx.recommendationGeneration.findUnique({ where: { id: 'all' }, select: { generation: true } }),
        tx.profile.findUnique({ where: { id: viewerProfileId }, select: { publishedRevisionId: true, partnerPreferences: { select: { version: true } } } }),
      ]);
      if (currentGeneration?.generation !== dataGeneration || currentViewer?.publishedRevisionId !== publishedRevisionId || currentViewer.partnerPreferences?.version !== preferenceVersion) return;
      const results = { viewerVisibilitySignature, entries } as unknown as Prisma.InputJsonValue;
      await tx.recommendationSnapshot.upsert({ where: { viewerProfileId }, create: { viewerProfileId, preferenceVersion, publishedRevisionId, dataGeneration, results, expiresAt }, update: { preferenceVersion, publishedRevisionId, dataGeneration, results, calculatedAt: now, expiresAt } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async recordAuthorizedOpen(userId: string, subjectProfileId: string) {
    const viewer = await this.findViewer(userId);
    if (!viewer || viewer.id === subjectProfileId) return;
    await this.prisma.profileView.upsert({
      where: { viewerProfileId_subjectProfileId: { viewerProfileId: viewer.id, subjectProfileId } },
      create: { viewerProfileId: viewer.id, subjectProfileId, viewedAt: new Date() },
      update: { viewedAt: new Date() },
    });
  }

  private findViewer(userId: string) {
    return this.prisma.profile.findFirst({
      where: { ...eligibleProfileWhere, createdByUserId: userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: profileSelect,
    });
  }
}

function hasActivePreferences(value: Prisma.JsonValue, modeValue: Prisma.JsonValue) {
  const values = asRecord(value);
  const modes = asRecord(modeValue);
  const configured = Object.keys(values).filter((key) => populated(values[key]));
  return configured.length > 0 && configured.every((key) => modes[key] === 'REQUIRED' || modes[key] === 'PREFERRED');
}

function asRecord(value: unknown): PreferenceRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as PreferenceRecord : {};
}

function populated(value: unknown): boolean {
  if (value == null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.values(value).some(populated);
  return true;
}

function facts(profile: RecommendationProfile): MatchFacts {
  const revision = profile.publishedRevision!;
  return {
    dateOfBirth: revision.dateOfBirth,
    countryCode: revision.countryCode,
    state: revision.state,
    city: revision.city,
    religion: revision.religion,
    community: revision.community,
    motherTongues: revision.motherTongues,
    highestQualification: revision.highestQualification,
    profession: revision.profession,
    familyType: revision.familyType,
    familyValues: revision.familyValues,
    dietPreference: revision.dietPreference,
    smoking: revision.smoking,
    alcohol: revision.alcohol,
    heightCm: revision.heightCm,
  };
}

function visibleSections(profile: RecommendationProfile) {
  const sections = new Set<string>();
  for (const [section, defaultVisible] of [
    [ProfileSectionKey.BASIC_INFORMATION, true],
    [ProfileSectionKey.LOCATION, true],
    [ProfileSectionKey.RELIGION_COMMUNITY, false],
    [ProfileSectionKey.EDUCATION, false],
    [ProfileSectionKey.CAREER, false],
    [ProfileSectionKey.FAMILY_DETAILS, false],
    [ProfileSectionKey.LIFESTYLE, false],
  ] as const) {
    const override = profile.sectionVisibilities.find((item) => item.section === section);
    if (override ? override.visibility !== ProfileVisibility.PRIVATE : defaultVisible) sections.add(section);
  }
  return sections;
}

function publicationTime(profile: RecommendationProfile) {
  return profile.adminDecisions[0]?.createdAt ?? profile.publishedRevision?.reviewedAt ?? profile.createdAt;
}

function visibilitySignature(profile: RecommendationProfile) {
  return [...visibleSections(profile)].sort().join(',');
}

export function snapshotEntryMatchesCandidate(entry: Pick<SnapshotEntry, 'publishedRevisionId' | 'preferenceVersion' | 'visibilitySignature'>, current: Pick<SnapshotEntry, 'publishedRevisionId' | 'preferenceVersion' | 'visibilitySignature'>) {
  return entry.publishedRevisionId === current.publishedRevisionId
    && entry.preferenceVersion === current.preferenceVersion
    && entry.visibilitySignature === current.visibilitySignature;
}

export function resolveSnapshotScore(entry: SnapshotEntry | undefined, current: Pick<SnapshotEntry, 'publishedRevisionId' | 'preferenceVersion' | 'visibilitySignature'>, calculate: () => ReturnType<typeof calculatePreferenceScore>) {
  if (entry && snapshotEntryMatchesCandidate(entry, current)) {
    return { reused: true, result: { excluded: false, ...entry.preferenceAlignment, unroundedScore: entry.sortScore, freshnessBonus: 0 } };
  }
  return { reused: false, result: calculate() };
}

function parseSnapshot(value: Prisma.JsonValue): SnapshotPayload | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const payload = value as Record<string, Prisma.JsonValue>;
  if (typeof payload.viewerVisibilitySignature !== 'string' || !Array.isArray(payload.entries)) return null;
  const entries: SnapshotEntry[] = [];
  for (const row of payload.entries) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
    const item = row as Record<string, Prisma.JsonValue>;
    const alignment = item.preferenceAlignment;
    if (typeof item.profileId !== 'string' || !alignment || typeof alignment !== 'object' || Array.isArray(alignment)) return null;
    const detail = alignment as Record<string, Prisma.JsonValue>;
    if (!(detail.score === null || typeof detail.score === 'number') || typeof detail.compared !== 'number' || typeof detail.configured !== 'number' || !(detail.coveragePercent === null || typeof detail.coveragePercent === 'number') || typeof detail.limitedInformation !== 'boolean' || !Array.isArray(detail.reasons) || !detail.reasons.every((reason) => typeof reason === 'string')) return null;
    if (typeof item.publishedRevisionId !== 'string' || typeof item.preferenceVersion !== 'number' || typeof item.visibilitySignature !== 'string' || !(item.sortScore === null || typeof item.sortScore === 'number') || typeof item.coverage !== 'number') return null;
    entries.push({ profileId: item.profileId, publishedRevisionId: item.publishedRevisionId, preferenceVersion: item.preferenceVersion, visibilitySignature: item.visibilitySignature, preferenceAlignment: detail as unknown as SnapshotEntry['preferenceAlignment'], sortScore: item.sortScore, coverage: item.coverage });
  }
  return { viewerVisibilitySignature: payload.viewerVisibilitySignature, entries };
}
