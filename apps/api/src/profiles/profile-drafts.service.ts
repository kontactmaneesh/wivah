import { validateCommunity, validateLanguages } from './matching-fields';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdminProfileDecisionType,
  NotificationType,
  MaritalStatus,
  ProfileGender,
  ProfileRevisionStatus,
  ProfileStatus,
  ProfileVisibility,
  ProfileSectionKey,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { parseAndValidateBirthDate } from './profile-birth-date';
import { createProfileCode } from './profile-code';
import { SubmitProfileDto, UpdateProfileDraftDto } from './profile-draft.dto';
import { NotificationsService } from '../notifications/notifications.service';

const sensitiveSections: ProfileSectionKey[] = [
  ProfileSectionKey.RELIGION_COMMUNITY, ProfileSectionKey.FAMILY_DETAILS, ProfileSectionKey.LIFESTYLE,
];

const draftInclude = {
  sectionVisibilities: { select: { section: true, visibility: true } },
  partnerPreferences: { select: { values: true } },
  adminDecisions: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: { decision: true, reason: true, createdAt: true, revisionId: true },
  },
  revisions: {
    where: { status: { in: [ProfileRevisionStatus.DRAFT, ProfileRevisionStatus.PENDING_APPROVAL, ProfileRevisionStatus.APPROVED, ProfileRevisionStatus.CHANGES_REQUESTED, ProfileRevisionStatus.REJECTED] } },
    orderBy: { revisionNumber: 'desc' as const },
    take: 1,
  },
};

const completionFields = 6;

@Injectable()
export class ProfileDraftsService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  async listForUser(userId: string, passwordPilot = false) {
    const profiles = await this.prisma.profile.findMany({
      where: {
        createdByUserId: userId,
        ...(passwordPilot ? {
          visibility: { in: [ProfileVisibility.PRIVATE, ProfileVisibility.REGISTERED_USERS] },
          status: { in: [ProfileStatus.DRAFT, ProfileStatus.PENDING_APPROVAL, ProfileStatus.APPROVED, ProfileStatus.CHANGES_REQUESTED, ProfileStatus.REJECTED] },
        } : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: draftInclude,
    });
    const primaryProfileId = profiles[0]?.id ?? null;
    profiles.sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime());
    return { data: profiles.map(toDraftResponse), meta: { primaryProfileId, passwordPilot } };
  }

  async getReviewStatus(userId: string, profileId: string) {
    const profile = await this.prisma.profile.findFirst({
      where: { id: profileId, createdByUserId: userId },
      select: {
        id: true,
        status: true,
        visibility: true,
        revisions: { orderBy: { revisionNumber: 'desc' }, take: 1, select: { id: true, revisionNumber: true, status: true, submittedAt: true, reviewedAt: true } },
        adminDecisions: { orderBy: { createdAt: 'desc' }, take: 1, select: { decision: true, reason: true, createdAt: true, revisionId: true } },
      },
    });
    if (!profile) throw new NotFoundException('Profile not found');
    return { data: { ...profile, latestDecision: profile.adminDecisions[0] ?? null }, meta: {} };
  }

  async getMemberPreview(userId: string, profileId: string) {
    const profile = await this.prisma.profile.findFirst({
      where: { id: profileId, createdByUserId: userId },
      select: {
        id: true,
        status: true,
        visibility: true,
        sectionVisibilities: { select: { section: true, visibility: true } },
        revisions: { orderBy: { revisionNumber: 'desc' }, take: 1, select: {
          status: true,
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
        } },
      },
    });
    if (!profile) throw new NotFoundException('Profile not found');

    const revision = profile.revisions[0];
    const visible = (section: string, fallback: boolean) => {
      const override = profile.sectionVisibilities.find((entry) => entry.section === section);
      return override ? override.visibility !== ProfileVisibility.PRIVATE : fallback;
    };
    const basicVisible = visible('BASIC_INFORMATION', true);
    const locationVisible = visible('LOCATION', true);
    const educationVisible = visible('EDUCATION', false);
    const careerVisible = visible('CAREER', false);
    const aboutVisible = visible('ABOUT_ME', true);
    const age = revision?.dateOfBirth ? calculateAge(revision.dateOfBirth) : null;
    return {
      data: {
        profileId: profile.id,
        status: profile.status,
        visibility: profile.visibility,
        privateDraft: profile.status === ProfileStatus.DRAFT,
        displayName: basicVisible ? revision?.displayName ?? null : null,
        age: basicVisible ? age : null,
        gender: basicVisible ? revision?.gender ?? null : null,
        maritalStatus: basicVisible ? revision?.maritalStatus ?? null : null,
        ...(locationVisible && revision?.city ? { city: revision.city } : {}),
        ...(locationVisible && revision?.countryCode ? { countryCode: revision.countryCode.trim() } : {}),
        ...(educationVisible && revision?.highestQualification ? { highestQualification: revision.highestQualification } : {}),
        ...(careerVisible && revision?.profession ? { profession: revision.profession } : {}),
        ...(aboutVisible && revision?.headline ? { headline: revision.headline } : {}),
        ...(aboutVisible && revision?.aboutMe ? { aboutMe: revision.aboutMe } : {}),
      },
      meta: {},
    };
  }

  async createForUser(userId: string) {
    const profile = await this.prisma.profile.create({
      data: {
        profileCode: createProfileCode(),
        createdByUserId: userId,
        status: ProfileStatus.DRAFT,
        visibility: ProfileVisibility.PRIVATE,
        revisions: { create: { revisionNumber: 1, status: ProfileRevisionStatus.DRAFT } },
      },
      include: draftInclude,
    });
    return { data: toDraftResponse(profile), meta: {} };
  }

  async startCorrections(userId: string, profileId: string) {
    const profile = await this.prisma.profile.findFirst({
      where: { id: profileId, createdByUserId: userId },
      include: draftInclude,
    });
    if (!profile) throw new NotFoundException('Profile not found');

    const latestDecision = profile.adminDecisions[0];
    const latestRevision = profile.revisions[0];
    const isExistingCorrection = profile.status === ProfileStatus.DRAFT
      && latestRevision?.status === ProfileRevisionStatus.DRAFT
      && latestDecision?.decision === AdminProfileDecisionType.CHANGES_REQUESTED
      && latestDecision.revisionId !== latestRevision.id;
    if (isExistingCorrection) return { data: toDraftResponse(profile), meta: {} };

    if (profile.status !== ProfileStatus.CHANGES_REQUESTED
      || profile.visibility !== ProfileVisibility.PRIVATE
      || profile.publishedRevisionId !== null
      || !latestRevision
      || latestRevision.status !== ProfileRevisionStatus.CHANGES_REQUESTED
      || latestDecision?.decision !== AdminProfileDecisionType.CHANGES_REQUESTED
      || latestDecision.revisionId !== latestRevision.id) {
      throw new ConflictException('This profile is not awaiting corrections. Refresh your profile and try again.');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const transitioned = await tx.profile.updateMany({
          where: {
            id: profileId,
            createdByUserId: userId,
            status: ProfileStatus.CHANGES_REQUESTED,
            visibility: ProfileVisibility.PRIVATE,
            publishedRevisionId: null,
          },
          data: { status: ProfileStatus.DRAFT },
        });
        if (transitioned.count !== 1) throw new ConflictException('This profile changed while corrections were starting. Refresh and try again.');

        await tx.profileRevision.create({
          data: {
            profileId,
            revisionNumber: latestRevision.revisionNumber + 1,
            status: ProfileRevisionStatus.DRAFT,
            displayName: latestRevision.displayName,
            gender: latestRevision.gender,
            genderDescription: latestRevision.genderDescription,
            dateOfBirth: latestRevision.dateOfBirth,
            heightCm: latestRevision.heightCm,
            preferredHeightMinCm: latestRevision.preferredHeightMinCm,
            preferredHeightMaxCm: latestRevision.preferredHeightMaxCm,
            maritalStatus: latestRevision.maritalStatus,
            maritalStatusDetails: latestRevision.maritalStatusDetails,
            headline: latestRevision.headline,
            aboutMe: latestRevision.aboutMe,
            countryCode: latestRevision.countryCode,
            state: latestRevision.state,
            city: latestRevision.city,
            highestQualification: latestRevision.highestQualification,
            profession: latestRevision.profession,
            religion: latestRevision.religion,
            community: latestRevision.community,
            familyType: latestRevision.familyType,
            familyValues: latestRevision.familyValues,
            dietPreference: latestRevision.dietPreference,
            smoking: latestRevision.smoking,
            alcohol: latestRevision.alcohol,
            motherTongues: latestRevision.motherTongues ?? Prisma.DbNull,
          },
        });
      });
    } catch (error) {
      // A second click racing the first returns the correction draft instead
      // of creating another revision or replacing the member's edits.
      if (error instanceof ConflictException) {
        const current = await this.prisma.profile.findFirst({ where: { id: profileId, createdByUserId: userId }, include: draftInclude });
        const revision = current?.revisions[0];
        const decision = current?.adminDecisions[0];
        if (current?.status === ProfileStatus.DRAFT && revision?.status === ProfileRevisionStatus.DRAFT
          && decision?.decision === AdminProfileDecisionType.CHANGES_REQUESTED && decision.revisionId !== revision.id) {
          return { data: toDraftResponse(current), meta: {} };
        }
      }
      throw error;
    }

    const updated = await this.prisma.profile.findUniqueOrThrow({ where: { id: profileId }, include: draftInclude });
    return { data: toDraftResponse(updated), meta: {} };
  }

  async updateDraft(userId: string, profileId: string, dto: UpdateProfileDraftDto, passwordPilot = false) {
    const profile = await this.prisma.profile.findFirst({
      where: {
        id: profileId,
        createdByUserId: userId,
      },
      include: draftInclude,
    });
    if (!profile) throw new NotFoundException('Profile not found');
    if (profile.status !== ProfileStatus.DRAFT || profile.revisions.length === 0) {
      throw new ConflictException('This profile does not have an editable draft');
    }

    const revision = profile.revisions[0];
    const nextPreferredHeightMinCm = dto.preferredHeightMinCm === undefined ? revision.preferredHeightMinCm : dto.preferredHeightMinCm;
    const nextPreferredHeightMaxCm = dto.preferredHeightMaxCm === undefined ? revision.preferredHeightMaxCm : dto.preferredHeightMaxCm;
    if (nextPreferredHeightMinCm !== null && nextPreferredHeightMaxCm !== null && nextPreferredHeightMaxCm < nextPreferredHeightMinCm) {
      throw new BadRequestException({ message: 'Preferred maximum height must be greater than or equal to the minimum height.', fields: ['preferredHeightMaxCm'] });
    }
    const update: Prisma.ProfileRevisionUpdateInput = {};
    if (dto.displayName !== undefined) update.displayName = dto.displayName;
    if (dto.gender !== undefined) update.gender = dto.gender;
    if (dto.genderDescription !== undefined) update.genderDescription = dto.genderDescription;
    if (dto.dateOfBirth !== undefined) {
      update.dateOfBirth = dto.dateOfBirth ? parseAndValidateBirthDate(dto.dateOfBirth) : null;
    }
    if (dto.heightCm !== undefined) update.heightCm = dto.heightCm;
    if (dto.preferredHeightMinCm !== undefined) update.preferredHeightMinCm = dto.preferredHeightMinCm;
    if (dto.preferredHeightMaxCm !== undefined) update.preferredHeightMaxCm = dto.preferredHeightMaxCm;
    if (dto.maritalStatus !== undefined) update.maritalStatus = dto.maritalStatus;
    if (dto.maritalStatusDetails !== undefined) update.maritalStatusDetails = dto.maritalStatusDetails;
    if (dto.headline !== undefined) update.headline = dto.headline;
    if (dto.aboutMe !== undefined) update.aboutMe = dto.aboutMe;
    if (dto.countryCode !== undefined) update.countryCode = dto.countryCode;
    if (dto.state !== undefined) update.state = dto.state;
    if (dto.city !== undefined) update.city = dto.city;
    if (dto.highestQualification !== undefined) update.highestQualification = dto.highestQualification;
    if (dto.profession !== undefined) update.profession = dto.profession;
    const religion = dto.religion === undefined ? revision.religion : dto.religion;
    const community = dto.community === undefined ? revision.community : dto.community;
    validateCommunity(religion, community);
    if (dto.motherTongues !== undefined) {
      if (dto.motherTongues !== null) validateLanguages(dto.motherTongues);
      update.motherTongues = dto.motherTongues ?? Prisma.DbNull;
    }
    if (dto.religion !== undefined) update.religion = dto.religion;
    if (dto.community !== undefined) update.community = dto.community;
    if (dto.familyType !== undefined) update.familyType = dto.familyType;
    if (dto.familyValues !== undefined) update.familyValues = dto.familyValues;
    if (dto.dietPreference !== undefined) update.dietPreference = dto.dietPreference;
    if (dto.smoking !== undefined) update.smoking = dto.smoking;
    if (dto.alcohol !== undefined) update.alcohol = dto.alcohol;


    const nextGender = dto.gender === undefined ? revision.gender : dto.gender;
    if (nextGender !== ProfileGender.SELF_DESCRIBED) update.genderDescription = null;
    const nextMaritalStatus = dto.maritalStatus === undefined ? revision.maritalStatus : dto.maritalStatus;
    if (nextMaritalStatus !== MaritalStatus.OTHER) update.maritalStatusDetails = null;

    const saved = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.profileRevision.updateMany({
        where: { id: revision.id, profileId, status: ProfileRevisionStatus.DRAFT, updatedAt: revision.updatedAt },
        data: update,
      });
      if (changed.count !== 1) {
        throw new ConflictException('Your saved profile changed. Refresh it before saving again.');
      }
      // Only inactive imported ranges still follow the original draft editor.
      if (dto.preferredHeightMinCm !== undefined || dto.preferredHeightMaxCm !== undefined) {
        const bounds = { min: nextPreferredHeightMinCm ?? undefined, max: nextPreferredHeightMaxCm ?? undefined };
        await tx.partnerPreference.updateMany({
          where: { profileId, importedBounds: true },
          data: { version: { increment: 1 }, values: bounds.min || bounds.max ? { height: bounds } : {} },
        });
      }
      if (dto.registeredSections !== undefined) {
        for (const section of sensitiveSections) {
          const visibility = dto.registeredSections.includes(section)
            ? ProfileVisibility.REGISTERED_USERS : ProfileVisibility.PRIVATE;
          await tx.profileSectionVisibility.upsert({
            where: { profileId_section: { profileId, section } },
            create: { profileId, section, visibility },
            update: { visibility },
          });
        }
      }
      return tx.profile.findUniqueOrThrow({ where: { id: profileId }, include: draftInclude });
    });
    return {
      data: toDraftResponse(saved),
      meta: {},
    };
  }

  async submitDraft(userId: string, profileId: string, dto: SubmitProfileDto, passwordPilot = false) {
    const profile = await this.prisma.profile.findFirst({
      where: { id: profileId, createdByUserId: userId },
      include: draftInclude,
    });
    if (!profile) throw new NotFoundException('Profile not found');
    const revision = profile.revisions[0];
    if (profile.status !== ProfileStatus.DRAFT || !revision || revision.status !== ProfileRevisionStatus.DRAFT) {
      throw new ConflictException('This profile is no longer an editable draft. Refresh your profile.');
    }
    if (revision.id !== dto.revisionId || revision.updatedAt.toISOString() !== dto.revisionUpdatedAt) {
      throw new ConflictException('Your saved profile changed. Refresh it and review the latest version.');
    }
    const missing: string[] = [];
    if (!revision.displayName?.trim() || revision.displayName.trim().length < 2) missing.push('displayName');
    if (!revision.gender || (revision.gender === ProfileGender.SELF_DESCRIBED && !revision.genderDescription?.trim())) missing.push('gender');
    if (!revision.dateOfBirth) missing.push('dateOfBirth');
    else {
      try { parseAndValidateBirthDate(revision.dateOfBirth.toISOString().slice(0, 10)); }
      catch { missing.push('dateOfBirth'); }
    }
    if (!revision.maritalStatus || (revision.maritalStatus === MaritalStatus.OTHER && !revision.maritalStatusDetails?.trim())) missing.push('maritalStatus');
    if (!revision.countryCode?.trim()) missing.push('countryCode');
    if (!revision.city?.trim()) missing.push('city');
    if (missing.length) throw new ConflictException({ message: 'Complete the required profile fields before submitting.', fields: missing });

    const submittedAt = new Date();
    const isCorrection = await this.prisma.$transaction(async (tx) => {
      const previousRevision = await tx.profileRevision.findFirst({
        where: { profileId, revisionNumber: revision.revisionNumber - 1 },
        select: { id: true },
      });
      const previousDecision = previousRevision ? await tx.adminProfileDecision.findFirst({
        where: { profileId, revisionId: previousRevision.id, decision: AdminProfileDecisionType.CHANGES_REQUESTED },
        select: { id: true },
      }) : null;
      const profileChange = await tx.profile.updateMany({ where: { id: profileId, createdByUserId: userId, status: ProfileStatus.DRAFT, visibility: ProfileVisibility.PRIVATE }, data: { status: ProfileStatus.PENDING_APPROVAL } });
      const revisionChange = await tx.profileRevision.updateMany({ where: { id: revision.id, profileId, status: ProfileRevisionStatus.DRAFT, updatedAt: revision.updatedAt }, data: { status: ProfileRevisionStatus.PENDING_APPROVAL, submittedAt } });
      if (profileChange.count !== 1 || revisionChange.count !== 1) throw new ConflictException('Your saved profile changed. Refresh and try again.');
      return previousDecision !== null && revision.revisionNumber > 1;
    });
    if (isCorrection) {
      await this.notifications.deliver({
        recipientId: userId, type: NotificationType.PROFILE_RESUBMITTED, sourceKey: revision.id,
        profileId, revisionId: revision.id, occurredAt: submittedAt,
      });
    }
    const updated = await this.prisma.profile.findUniqueOrThrow({ where: { id: profileId }, include: draftInclude });
    return { data: toDraftResponse(updated), meta: {} };
  }
}

function calculateAge(dateOfBirth: Date, today = new Date()) {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const monthDifference = today.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (monthDifference < 0 || (monthDifference === 0 && today.getUTCDate() < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}

function toDraftResponse(profile: Prisma.ProfileGetPayload<{ include: typeof draftInclude }>) {
  const revision = profile.revisions[0] ?? null;
  const settings = profile.partnerPreferences;
  const bounds = (settings?.values as { height?: { min?: number, max?: number } } | undefined)?.height;
  const complete = revision ? [
    Boolean(revision.displayName?.trim()),
    revision.gender !== null && (revision.gender !== ProfileGender.SELF_DESCRIBED || Boolean(revision.genderDescription?.trim())),
    revision.dateOfBirth !== null,
    revision.maritalStatus !== null && (revision.maritalStatus !== MaritalStatus.OTHER || Boolean(revision.maritalStatusDetails?.trim())),
    Boolean(revision.countryCode?.trim()),
    Boolean(revision.city?.trim()),
  ].filter(Boolean).length : 0;

  return {
    id: profile.id,
    status: profile.status,
    visibility: profile.visibility,
    submittedAt: revision?.submittedAt?.toISOString() ?? null,
    revision: revision ? {
      id: revision.id,
      revisionNumber: revision.revisionNumber,
      updatedAt: revision.updatedAt.toISOString(),
      status: revision.status,
      displayName: revision.displayName,
      gender: revision.gender,
      genderDescription: revision.genderDescription,
      dateOfBirth: revision.dateOfBirth?.toISOString().slice(0, 10) ?? null,
      heightCm: revision.heightCm,
      preferredHeightMinCm: settings ? bounds?.min ?? null : revision.preferredHeightMinCm,
      preferredHeightMaxCm: settings ? bounds?.max ?? null : revision.preferredHeightMaxCm,
      maritalStatus: revision.maritalStatus,
      maritalStatusDetails: revision.maritalStatusDetails,
      headline: revision.headline,
      aboutMe: revision.aboutMe,
      countryCode: revision.countryCode?.trim() ?? null,
      state: revision.state,
      city: revision.city,
      highestQualification: revision.highestQualification,
      profession: revision.profession,
      registeredSections: profile.sectionVisibilities
        .filter(row => sensitiveSections.includes(row.section) && row.visibility === ProfileVisibility.REGISTERED_USERS)
        .map(row => row.section),
      religion: revision.religion,
      community: revision.community,
      familyType: revision.familyType,
      familyValues: revision.familyValues,
      dietPreference: revision.dietPreference,
      smoking: revision.smoking,
      alcohol: revision.alcohol,
      motherTongues: revision.motherTongues,

    } : null,
    completion: {
      percent: Math.round((complete / completionFields) * 100),
      completeRequiredFields: complete,
      requiredFields: completionFields,
    },
    latestDecision: profile.adminDecisions[0] ? {
      decision: profile.adminDecisions[0].decision,
      reason: profile.adminDecisions[0].reason,
      revisionId: profile.adminDecisions[0].revisionId,
      decidedAt: profile.adminDecisions[0].createdAt.toISOString(),
    } : null,
    correctionOfRevisionId: profile.status === ProfileStatus.DRAFT
      && profile.adminDecisions[0]?.decision === AdminProfileDecisionType.CHANGES_REQUESTED
      && profile.adminDecisions[0].revisionId !== revision?.id
      ? profile.adminDecisions[0].revisionId
      : null,
  };
}
