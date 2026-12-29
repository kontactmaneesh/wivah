export type PublicProfileCategory = 'BRIDE' | 'GROOM';

export type PublicProfileGender = 'WOMAN' | 'MAN' | 'NON_BINARY' | 'SELF_DESCRIBED' | 'PREFER_NOT_TO_SAY';

export type PublicMaritalStatus = 'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'SEPARATED' | 'OTHER';

export interface PublicProfileSummary {
  id: string;
  profileCode: string;
  visibility?: 'PUBLIC' | 'REGISTERED_USERS';
  displayName: string;
  age: number;
  gender: PublicProfileGender;
  maritalStatus: PublicMaritalStatus | null;
  city?: string;
  countryCode?: string;
  highestQualification?: string;
  profession?: string;
  headline?: string;
  aboutMe?: string;
  photoIds?: string[];
}

export interface GuestSearchFilters {
  category: PublicProfileCategory;
  ageRange: string;
  city: string;
  keyword: string;
}

export interface PublicProfileSearchMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PublicProfileSearchResult {
  data: PublicProfileSummary[];
  meta: PublicProfileSearchMeta;
}
