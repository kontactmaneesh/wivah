import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ConfirmLookingForDto, UpdatePartnerPreferencesDto } from './partner-preferences.dto';

import { validatePreferences } from './matching-fields';

const settings = { profileId: true, version: true, values: true, modes: true, lookingFor: true, lookingForConfirmedAt: true };

@Injectable()
export class PartnerPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string, profileId: string) {
    await this.assertOwner(userId, profileId);
    const saved = await this.prisma.partnerPreference.findUnique({ where: { profileId }, select: settings });
    if (!saved) {
      const revision = await this.prisma.profileRevision.findFirst({
        where: { profileId }, orderBy: { revisionNumber: 'desc' },
        select: { preferredHeightMinCm: true, preferredHeightMaxCm: true, gender: true },
      });
      const min = revision?.preferredHeightMinCm ?? undefined;
      const max = revision?.preferredHeightMaxCm ?? undefined;
      const values = min || max ? { height: { min, max } } : {};
      return { data: { profileId, version: 0, values, modes: {}, lookingFor: null, lookingForConfirmedAt: null, suggestedLookingFor: suggestion(revision?.gender) }, meta: {} };
    }
    const revision = await this.prisma.profileRevision.findFirst({ where: { profileId }, orderBy: { revisionNumber: 'desc' }, select: { gender: true } });
    return { data: { ...saved, suggestedLookingFor: suggestion(revision?.gender) }, meta: {} };
  }

  async update(userId: string, profileId: string, dto: UpdatePartnerPreferencesDto) {
    await this.assertOwner(userId, profileId);
    validatePreferences(dto.values, dto.modes);
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.version === 0) {
        try {
          const created = await tx.partnerPreference.create({ select: settings, data: { profileId, version: 1, values: dto.values as Prisma.InputJsonValue, modes: dto.modes as Prisma.InputJsonValue } });
          await invalidateRecommendations(tx);
          return created;
        } catch (error) {
          if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
          throw new ConflictException({ message: 'Preferences changed. Reload them and try again.', code: 'PREFERENCES_VERSION_CONFLICT' });
        }
      }
      const result = await tx.partnerPreference.updateMany({
        where: { profileId, version: dto.version },
        data: { importedBounds: false, version: { increment: 1 }, values: dto.values as Prisma.InputJsonValue, modes: dto.modes as Prisma.InputJsonValue },
      });
      if (result.count !== 1) throw new ConflictException({ message: 'Preferences changed. Reload them and try again.', code: 'PREFERENCES_VERSION_CONFLICT' });
      await invalidateRecommendations(tx);
      return tx.partnerPreference.findUniqueOrThrow({ where: { profileId }, select: settings });
    });
    return { data: updated, meta: {} };
  }

  async confirmLookingFor(userId: string, profileId: string, dto: ConfirmLookingForDto) {
    await this.assertOwner(userId, profileId);
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.version === 0) {
        try {
          const created = await tx.partnerPreference.create({ select: settings, data: { profileId, version: 1, values: {}, modes: {}, lookingFor: dto.lookingFor, lookingForConfirmedAt: new Date() } });
          await invalidateRecommendations(tx);
          return created;
        } catch (error) {
          if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
          throw new ConflictException({ message: 'Preferences changed. Reload them and try again.', code: 'PREFERENCES_VERSION_CONFLICT' });
        }
      }
      const result = await tx.partnerPreference.updateMany({ where: { profileId, version: dto.version }, data: { version: { increment: 1 }, lookingFor: dto.lookingFor, lookingForConfirmedAt: new Date() } });
      if (result.count !== 1) throw new ConflictException({ message: 'Preferences changed. Reload them and try again.', code: 'PREFERENCES_VERSION_CONFLICT' });
      await invalidateRecommendations(tx);
      return tx.partnerPreference.findUniqueOrThrow({ where: { profileId }, select: settings });
    });
    return { data: updated, meta: {} };
  }

  private async assertOwner(userId: string, profileId: string) {
    const profile = await this.prisma.profile.findFirst({ where: { id: profileId, createdByUserId: userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Profile not found');
  }
}

async function invalidateRecommendations(tx: Prisma.TransactionClient) {
  await tx.recommendationGeneration.update({ where: { id: 'all' }, data: { generation: { increment: 1 } } });
  await tx.recommendationSnapshot.deleteMany();
}

function suggestion(gender: string | null | undefined): 'BRIDE' | 'GROOM' | null {
  if (gender === 'WOMAN') return 'GROOM';
  if (gender === 'MAN') return 'BRIDE';
  return null;
}
