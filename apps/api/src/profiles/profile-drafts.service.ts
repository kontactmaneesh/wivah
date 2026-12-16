import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  MaritalStatus,
  ProfileGender,
  ProfileRevisionStatus,
  ProfileStatus,
  ProfileVisibility,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { UpdateProfileDraftDto } from './profile-draft.dto';

const draftInclude = {
  revisions: {
    where: { status: ProfileRevisionStatus.DRAFT },
    orderBy: { revisionNumber: 'desc' as const },
    take: 1,
  },
};

const completionFields = 6;

@Injectable()
export class ProfileDraftsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const profiles = await this.prisma.profile.findMany({
      where: { createdByUserId: userId },
      orderBy: { updatedAt: 'desc' },
      include: draftInclude,
    });
    return { data: profiles.map(toDraftResponse), meta: {} };
  }

  async createForUser(userId: string) {
    const profile = await this.prisma.profile.create({
      data: {
        createdByUserId: userId,
        status: ProfileStatus.DRAFT,
        visibility: ProfileVisibility.PRIVATE,
        revisions: { create: { revisionNumber: 1, status: ProfileRevisionStatus.DRAFT } },
      },
      include: draftInclude,
    });
    return { data: toDraftResponse(profile), meta: {} };
  }

  async updateDraft(userId: string, profileId: string, dto: UpdateProfileDraftDto) {
    const profile = await this.prisma.profile.findFirst({
      where: { id: profileId, createdByUserId: userId },
      include: draftInclude,
    });
    if (!profile) throw new NotFoundException('Profile not found');
    if (profile.status !== ProfileStatus.DRAFT || profile.revisions.length === 0) {
      throw new ConflictException('This profile does not have an editable draft');
    }

    const revision = profile.revisions[0];
    const update: Prisma.ProfileRevisionUpdateInput = {};
    if (dto.displayName !== undefined) update.displayName = dto.displayName;
    if (dto.gender !== undefined) update.gender = dto.gender;
    if (dto.genderDescription !== undefined) update.genderDescription = dto.genderDescription;
    if (dto.dateOfBirth !== undefined) {
      update.dateOfBirth = dto.dateOfBirth ? parseAndValidateBirthDate(dto.dateOfBirth) : null;
    }
    if (dto.heightCm !== undefined) update.heightCm = dto.heightCm;
    if (dto.maritalStatus !== undefined) update.maritalStatus = dto.maritalStatus;
    if (dto.maritalStatusDetails !== undefined) update.maritalStatusDetails = dto.maritalStatusDetails;
    if (dto.headline !== undefined) update.headline = dto.headline;
    if (dto.aboutMe !== undefined) update.aboutMe = dto.aboutMe;
    if (dto.countryCode !== undefined) update.countryCode = dto.countryCode;
    if (dto.state !== undefined) update.state = dto.state;
    if (dto.city !== undefined) update.city = dto.city;
    if (dto.highestQualification !== undefined) update.highestQualification = dto.highestQualification;
    if (dto.profession !== undefined) update.profession = dto.profession;

    const nextGender = dto.gender === undefined ? revision.gender : dto.gender;
    if (nextGender !== ProfileGender.SELF_DESCRIBED) update.genderDescription = null;
    const nextMaritalStatus = dto.maritalStatus === undefined ? revision.maritalStatus : dto.maritalStatus;
    if (nextMaritalStatus !== MaritalStatus.OTHER) update.maritalStatusDetails = null;

    const savedRevision = await this.prisma.profileRevision.update({
      where: { id: revision.id },
      data: update,
    });
    return {
      data: toDraftResponse({ ...profile, revisions: [savedRevision] }),
      meta: {},
    };
  }
}

function toDraftResponse(profile: Prisma.ProfileGetPayload<{ include: typeof draftInclude }>) {
  const revision = profile.revisions[0] ?? null;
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
    revision: revision ? {
      id: revision.id,
      revisionNumber: revision.revisionNumber,
      status: revision.status,
      displayName: revision.displayName,
      gender: revision.gender,
      genderDescription: revision.genderDescription,
      dateOfBirth: revision.dateOfBirth?.toISOString().slice(0, 10) ?? null,
      heightCm: revision.heightCm,
      maritalStatus: revision.maritalStatus,
      maritalStatusDetails: revision.maritalStatusDetails,
      headline: revision.headline,
      aboutMe: revision.aboutMe,
      countryCode: revision.countryCode?.trim() ?? null,
      state: revision.state,
      city: revision.city,
      highestQualification: revision.highestQualification,
      profession: revision.profession,
    } : null,
    completion: {
      percent: Math.round((complete / completionFields) * 100),
      completeRequiredFields: complete,
      requiredFields: completionFields,
    },
  };
}

function parseAndValidateBirthDate(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateValue) {
    throw new BadRequestException('Enter a valid date of birth');
  }

  const today = new Date();
  const minimumBirthDate = new Date(Date.UTC(today.getUTCFullYear() - 18, today.getUTCMonth(), today.getUTCDate()));
  if (date > minimumBirthDate) {
    throw new BadRequestException('Profile subjects must be at least 18 years old');
  }
  return date;
}
