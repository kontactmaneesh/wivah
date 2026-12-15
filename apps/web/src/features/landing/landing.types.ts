export type PublicProfileCategory = 'BRIDE' | 'GROOM';

export interface PublicProfile {
  id: string;
  name: string;
  age: number;
  category: PublicProfileCategory;
  genderLabel: string;
  maritalStatus: string;
  city: string;
  profession: string;
  education: string;
  headline: string;
  image: string;
}

export interface GuestSearchFilters {
  category: PublicProfileCategory;
  ageRange: string;
  city: string;
  keyword: string;
}
