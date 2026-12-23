import { Transform, Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, ArrayMaxSize, ArrayMinSize } from 'class-validator';

export class SaveShortlistDto {
  @IsUUID()
  profileId!: string;
}

export class ShortlistPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() || undefined : value)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class ShortlistStatusDto {
  @Transform(({ value }) => typeof value === 'string' ? value.split(',') : value)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  profileIds!: string[];
}
