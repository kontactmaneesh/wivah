export type MockProfileFields = Record<string, string>;

export const MOCK_PROFILE_STORAGE_KEY = 'wivah:local-demo:rahul-profile:v1';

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

export function readMockProfile(): MockProfileFields {
  try {
    const saved = window.localStorage.getItem(MOCK_PROFILE_STORAGE_KEY);
    if (!saved) return { ...rahulSampleProfile };
    const parsed: unknown = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...rahulSampleProfile };
    const validFields = Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    return { ...rahulSampleProfile, ...validFields };
  } catch {
    return { ...rahulSampleProfile };
  }
}

export function saveMockProfile(fields: MockProfileFields) {
  window.localStorage.setItem(MOCK_PROFILE_STORAGE_KEY, JSON.stringify(fields));
}

export function getMockRequiredCompletion(fields = readMockProfile()) {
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
