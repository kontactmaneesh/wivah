import { catalogue } from './matching-fields';
import { MaritalStatus, ProfileGender } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsArray,
  ValidateIf,
  ArrayUnique,
  IsString,
  IsUUID,
  Validate,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
  MinLength,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

@ValidatorConstraint({ name: 'preferredHeightRangeOrder', async: false })
class PreferredHeightRangeOrder implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments) {
    const draft = args.object as UpdateProfileDraftDto;
    return draft.preferredHeightMinCm == null || draft.preferredHeightMaxCm == null || draft.preferredHeightMaxCm >= draft.preferredHeightMinCm;
  }

  defaultMessage() {
    return 'preferredHeightMaxCm must be greater than or equal to preferredHeightMinCm';
  }
}

function trimOrNull(value: unknown) {
  if (typeof value !== 'string') return value;
  return value.trim() || null;
}

export class UpdateProfileDraftDto {
  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName?: string | null;

  @IsOptional()
  @IsEnum(ProfileGender)
  gender?: ProfileGender | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(100)
  genderDescription?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateOfBirth?: string | null;

  @IsOptional()
  @Transform(({ value }) => value === '' || value === null ? null : Number(value))
  @IsInt()
  @Min(1)
  heightCm?: number | null;

  @IsOptional()
  @Transform(({ value }) => value === '' || value === null ? null : Number(value))
  @IsInt()
  @Min(1)
  preferredHeightMinCm?: number | null;

  @IsOptional()
  @Transform(({ value }) => value === '' || value === null ? null : Number(value))
  @IsInt()
  @Min(1)
  @Validate(PreferredHeightRangeOrder)
  preferredHeightMaxCm?: number | null;

  @IsOptional()
  @IsEnum(MaritalStatus)
  maritalStatus?: MaritalStatus | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(100)
  maritalStatusDetails?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(120)
  headline?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(1000)
  aboutMe?: string | null;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsIn(['IN'])
  countryCode?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(100)
  state?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(150)
  highestQualification?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimOrNull(value))
  @IsString()
  @MaxLength(120)
  profession?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @ArrayUnique()
  @IsArray()
  @IsIn(['RELIGION_COMMUNITY', 'FAMILY_DETAILS', 'LIFESTYLE'], { each: true })
  registeredSections?: string[];

  @IsOptional()
  @IsIn(catalogue.religion)
  religion?: string | null;

  @IsOptional()
  @IsIn(catalogue.community)
  community?: string | null;

  @IsOptional()
  @IsIn(catalogue.familyType)
  familyType?: string | null;

  @IsOptional()
  @IsIn(catalogue.familyValues)
  familyValues?: string | null;

  @IsOptional()
  @IsIn(catalogue.dietPreference)
  dietPreference?: string | null;

  @IsOptional()
  @IsIn(catalogue.smoking)
  smoking?: string | null;

  @IsOptional()
  @IsIn(catalogue.alcohol)
  alcohol?: string | null;

  @IsOptional()
  @IsArray()
  motherTongues?: { code: string, primary?: boolean }[] | null;
}

export class SubmitProfileDto {
  @IsUUID()
  @IsString()
  revisionId!: string;

  @IsDateString()
  revisionUpdatedAt!: string;
}
