import type { GuestSearchFilters, PublicProfileCategory } from './landing.types';

export const INITIAL_GUEST_FILTERS: GuestSearchFilters = {
  category: 'BRIDE',
  ageRange: '',
  city: '',
  keyword: '',
};

export const PROFILE_CATEGORY_OPTIONS: { value: PublicProfileCategory; label: string }[] = [
  { value: 'BRIDE', label: 'Bride' },
  { value: 'GROOM', label: 'Groom' },
];

export const AGE_RANGE_OPTIONS = [
  { value: '', label: 'Any age' },
  { value: '18-23', label: '18–23 yrs' },
  { value: '24-32', label: '24–32 yrs' },
  { value: '33-40', label: '33–40 yrs' },
  { value: '41-150', label: '41+ yrs' },
];
