import { Type } from 'class-transformer';
import { IsEmail, IsObject, IsString, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { SignupProfileDto } from './otp.dto';

export class PasswordLoginDto {
  @ValidateIf((body: PasswordLoginDto) => body.email !== undefined)
  @IsString()
  @MaxLength(320)
  email?: string;

  @ValidateIf((body: PasswordLoginDto) => body.mobileNumber !== undefined)
  @IsString()
  @MaxLength(40)
  mobileNumber?: string;

  @IsString()
  @MaxLength(512)
  password!: string;
}

export class PasswordRegisterDto extends PasswordLoginDto {
  @IsObject()
  @ValidateNested()
  @Type(() => SignupProfileDto)
  signupProfile!: SignupProfileDto;
}

export class VerifiedRegistrationDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MaxLength(512)
  password!: string;

  @ValidateIf((body: VerifiedRegistrationDto) => body.mobileNumber !== undefined)
  @IsString()
  @MaxLength(40)
  mobileNumber?: string;

  @IsObject()
  @ValidateNested()
  @Type(() => SignupProfileDto)
  signupProfile!: SignupProfileDto;
}

export class PasswordProofDto {
  @IsString()
  @MaxLength(512)
  password!: string;
}

export class EmailChangeDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MaxLength(512)
  currentPassword!: string;
}
