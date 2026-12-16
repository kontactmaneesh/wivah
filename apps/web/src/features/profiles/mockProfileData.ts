export type MockProfileFields = Record<string, string>;
export const LEGACY_MOCK_PROFILE_STORAGE_KEY = 'wivah:local-demo:rahul-profile:v1';

export const rahulSampleProfile: MockProfileFields = {
  displayName: 'Rahul Sharma',
  gender: 'MAN',
  genderDescription: '',
  dateOfBirth: '1994-08-12',
  heightCm: '178',
  maritalStatus: 'NEVER_MARRIED',
  maritalStatusDetails: '',
  headline: 'An optimistic software professional who values family and curiosity.',
  religion: 'Hindu',
  religionOther: '',
  community: 'Sample community',
  subCommunity: '',
  motherTongue: 'Hindi',
  languages: 'English, Hindi',
  countryCode: 'IN',
  state: 'Karnataka',
  city: 'Bengaluru',
  relocationPreference: 'OPEN',
  highestQualification: 'M.Tech',
  qualificationDetails: 'Computer Science',
  institution: 'Sample Institute of Technology',
  graduationYear: '2017',
  additionalEducation: '',
  employmentStatus: 'EMPLOYED',
  profession: 'Software engineer',
  employer: 'Sample technology company',
  workLocation: 'Bengaluru',
  annualIncomeRange: '10–20 LPA',
  incomeCurrency: 'INR',
  familyType: 'NUCLEAR',
  familyValues: 'MODERATE',
  fatherDetails: 'Business owner',
  motherDetails: 'Teacher',
  siblings: 'One younger sister',
  familyLocation: 'Bengaluru',
  familyDescription: 'A close-knit family that values kindness, learning, and time together.',
  dietPreference: 'VEGETARIAN',
  smoking: 'NO',
  alcohol: 'PREFER_NOT_TO_SAY',
  hobbies: 'Reading, hiking, cooking',
  lifestyleDescription: 'Enjoys quiet weekends, exploring new places, and staying active.',
  preferredAgeMin: '26',
  preferredAgeMax: '32',
  preferredHeightMinCm: '',
  preferredHeightMaxCm: '',
  preferredMaritalStatuses: 'NEVER_MARRIED',
  preferredReligions: '',
  preferredCommunities: '',
  preferredLocations: '',
  preferredEducation: '',
  preferredProfessions: '',
  additionalExpectations: '',
  aboutMe: 'I am thoughtful, family-oriented, and enjoy building a meaningful life through small everyday moments. I value open communication, humour, and mutual respect.',
};

export function getMockRequiredCompletion(fields: MockProfileFields = rahulSampleProfile) {
  const completed = [
    Boolean(fields.displayName?.trim()),
    Boolean(fields.gender && (fields.gender !== 'SELF_DESCRIBED' || fields.genderDescription?.trim())),
    Boolean(fields.dateOfBirth),
    Boolean(fields.maritalStatus && (fields.maritalStatus !== 'OTHER' || fields.maritalStatusDetails?.trim())),
    Boolean(fields.countryCode),
    Boolean(fields.city?.trim()),
  ].filter(Boolean).length;
  return { completed, total: 6, percent: Math.round(completed / 6 * 100) };
}

export function readLegacyMockProfile(): MockProfileFields | null {
  try {
    const stored = window.localStorage.getItem(LEGACY_MOCK_PROFILE_STORAGE_KEY);
    if (!stored) return null;
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const legacy = parsed as Record<string, unknown>;
    return Object.fromEntries(Object.keys(rahulSampleProfile)
      .filter((key) => typeof legacy[key] === 'string')
      .map((key) => [key, legacy[key] as string]));
  } catch {
    return null;
  }
}

export function clearLegacyMockProfile() {
  try {
    window.localStorage.removeItem(LEGACY_MOCK_PROFILE_STORAGE_KEY);
  } catch {
    // Legacy browser storage is optional after the database draft is loaded.
  }
}
