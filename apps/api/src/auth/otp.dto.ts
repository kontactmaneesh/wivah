import { OtpPurpose } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsString,
  Length,
  MaxLength,
  Matches,
} from 'class-validator';

export class EmailOtpDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}

export class VerifyOtpDto extends EmailOtpDto {
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code!: string;
}
