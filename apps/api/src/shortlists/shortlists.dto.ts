import { Transform, Type } from 'class-transformer';
import { IsArray, IsInt, IsUUID, Max, Min, ArrayMaxSize, ArrayMinSize } from 'class-validator';

export class SaveShortlistDto {
  @IsUUID()
  profileId!: string;
}

export class ShortlistPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  pageSize = 12;
}

export class ShortlistStatusDto {
  @Transform(({ value }) => typeof value === 'string' ? value.split(',') : value)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  profileIds!: string[];
}
