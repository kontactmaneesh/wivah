import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { SaveLocalMockProfileDto } from './local-mock-profile.dto';

const MOCK_PROFILE_ID = 'rahul';
const MAX_PAYLOAD_BYTES = 32 * 1024;
const MAX_FIELD_LENGTH = 2_000;

const allowedFields = new Set([
  'displayName', 'gender', 'genderDescription', 'dateOfBirth', 'heightCm', 'maritalStatus',
  'maritalStatusDetails', 'headline', 'religion', 'religionOther', 'community', 'subCommunity',
  'motherTongue', 'languages', 'countryCode', 'state', 'city', 'relocationPreference',
  'relocationPreferredLocations', 'highestQualification', 'qualificationDetails', 'institution',
  'graduationYear', 'additionalEducation', 'employmentStatus', 'profession', 'employer',
  'workLocation', 'annualIncomeRange', 'incomeCurrency', 'familyType', 'familyValues',
  'fatherDetails', 'motherDetails', 'siblings', 'familyLocation', 'familyDescription',
  'dietPreference', 'smoking', 'alcohol', 'hobbies', 'lifestyleDescription', 'preferredAgeMin',
  'preferredAgeMax', 'preferredHeightMinCm', 'preferredHeightMaxCm', 'preferredMaritalStatuses',
  'preferredReligions', 'preferredCommunities', 'preferredLocations', 'preferredEducation',
  'preferredProfessions', 'additionalExpectations', 'aboutMe',
]);

@Injectable()
export class LocalMockProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getDraft() {
    const draft = await this.prisma.localMockProfileDraft.findUnique({
      where: { id: MOCK_PROFILE_ID },
    });

    return {
      data: { fields: draft?.fields ?? null, updatedAt: draft?.updatedAt ?? null },
      meta: {},
    };
  }

  async saveDraft(dto: SaveLocalMockProfileDto) {
    const fields = validateFields(dto.fields);
    const serialized = JSON.stringify(fields);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
      throw new BadRequestException('Mock profile data exceeds the local preview size limit');
    }

    const draft = await this.prisma.localMockProfileDraft.upsert({
      where: { id: MOCK_PROFILE_ID },
      create: { id: MOCK_PROFILE_ID, fields: fields as Prisma.InputJsonValue },
      update: { fields: fields as Prisma.InputJsonValue },
    });

    return {
      data: { fields: draft.fields, updatedAt: draft.updatedAt },
      meta: {},
    };
  }
}

function validateFields(input: Record<string, unknown>): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!allowedFields.has(key)) throw new BadRequestException(`Unknown profile field: ${key}`);
    if (typeof value !== 'string') throw new BadRequestException(`Profile field ${key} must be text`);
    if (value.length > MAX_FIELD_LENGTH) throw new BadRequestException(`Profile field ${key} is too long`);
    fields[key] = value;
  }
  return fields;
}
