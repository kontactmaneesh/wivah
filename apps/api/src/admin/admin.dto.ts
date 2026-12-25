import { AdminProfileDecisionType, ProfileStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class AdminLoginDto {
  @IsString() @MaxLength(320) email!: string;
  @IsString() @MaxLength(128) password!: string;
}

export class AdminProfileQueryDto {
  @IsOptional() @IsEnum(ProfileStatus) status?: ProfileStatus;
  @Transform(({ value }) => Number(value)) @IsInt() @Min(1) page = 1;
  @Transform(({ value }) => Number(value)) @IsInt() @Min(1) @Max(50) pageSize = 20;
}

export class AdminDecisionDto {
  @IsEnum(AdminProfileDecisionType) decision!: AdminProfileDecisionType;
  @IsOptional() @IsString() @MaxLength(1000) reason?: string;
  @IsUUID() revisionId!: string;
}
