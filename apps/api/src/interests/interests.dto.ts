import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateInterestDto {
  @IsUUID()
  recipientProfileId!: string;

  @IsString()
  consentProof!: string;
}

export class ContactConsentDto {
  @IsString()
  consentProof!: string;
}

export class InterestPageDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;
}
