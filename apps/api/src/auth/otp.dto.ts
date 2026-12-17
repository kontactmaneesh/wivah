import { OtpPurpose, ProfileGender } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsString,
  Length,
  MaxLength,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class EmailOtpDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}

export class SignupProfileDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 80)
  displayName!: string;

  @IsEnum(ProfileGender)
  gender!: ProfileGender;

  @ValidateIf((profile: SignupProfileDto) => profile.gender === ProfileGender.SELF_DESCRIBED)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  genderDescription?: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateOfBirth!: string;
}

export class VerifyOtpDto extends EmailOtpDto {
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code!: string;

  @ValidateIf((dto: VerifyOtpDto) => dto.signupProfile !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => SignupProfileDto)
  signupProfile?: SignupProfileDto;
}
