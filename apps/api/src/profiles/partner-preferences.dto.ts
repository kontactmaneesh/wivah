import { IsIn, IsInt, IsObject, Max, Min } from 'class-validator';

export class UpdatePartnerPreferencesDto {
  @IsInt()
  @Min(0)
  @Max(2147483646)
  version!: number;

  @IsObject()
  values!: Record<string, unknown>;

  @IsObject()
  modes!: Record<string, unknown>;
}

export class ConfirmLookingForDto {
  @IsInt()
  @Min(0)
  @Max(2147483646)
  version!: number;

  @IsIn(['BRIDE', 'GROOM'])
  lookingFor!: 'BRIDE' | 'GROOM';
}
