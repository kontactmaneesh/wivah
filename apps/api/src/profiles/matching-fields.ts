import { BadRequestException } from '@nestjs/common';

// Local pilot references. Extend these only with reviewed catalogue entries.
const communities: Record<string, string[]> = {
  HINDU: ['NAIR', 'EZHAVA'], CHRISTIAN: ['CATHOLIC', 'ORTHODOX'],
  MUSLIM: ['SUNNI', 'SHIA'], SIKH: [], JAIN: [], BUDDHIST: [], PARSI: [],
};
const consumption = ['NO', 'OCCASIONALLY', 'YES'];
const choices = {
  religion: Object.keys(communities),
  community: Object.values(communities).flat(),
  motherTongues: ['AS', 'BN', 'EN', 'GU', 'HI', 'KN', 'ML', 'MR', 'OR', 'PA', 'TA', 'TE', 'UR'],
  dietPreference: ['VEGETARIAN', 'NON_VEGETARIAN', 'EGGETARIAN', 'VEGAN'],
  smoking: consumption,
  alcohol: consumption,
  familyType: ['NUCLEAR', 'JOINT'],
  familyValues: ['TRADITIONAL', 'MODERATE', 'LIBERAL'],
  location: ['Bengaluru','Bhubaneswar','Chennai','Coimbatore','Goa','Guwahati','Hyderabad','Jaipur',
    'Kochi','Kolhapur','Kolkata','Lucknow','Mumbai','Mysuru','Nashik','Pune'],
  education: ['MBA','B.Tech','M.Tech','M.Sc.','B.Des.','CA','B.Arch.','B.Pharm.','B.E. Mechanical','BVSc & AH','M.A. Economics','M.Ed.'],
  profession: ['Architect','Chartered Accountant','Civil Engineer','Civil Services Officer','Data Analyst',
    'Data Scientist','Finance Analyst','Mechanical Engineer','Operations Director','Pharmacist',
    'Product Designer','Product Manager','Public Health Researcher','Senior Sustainability Program Manager','Software Engineer'],
};

export const catalogue = {
  ...choices,
  community: [...choices.community, 'OTHER'],
  familyType: [...choices.familyType, 'OTHER'],
  familyValues: [...choices.familyValues, 'OTHER'],
  dietPreference: [...choices.dietPreference, 'OTHER', 'PREFER_NOT_TO_SAY'],
  smoking: [...choices.smoking, 'PREFER_NOT_TO_SAY'],
  alcohol: [...choices.alcohol, 'PREFER_NOT_TO_SAY'],
};

function check(valid: unknown, field: string): asserts valid {
  if (!valid) throw new BadRequestException({ message: 'Invalid selection or range.', fields: [field] });
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function selections(value: unknown, field: keyof typeof catalogue): asserts value is string[] {
  check(Array.isArray(value) && value.length > 0 && value.length <= 20 &&
    new Set(value).size === value.length &&
    value.every(item => typeof item === 'string' && catalogue[field].includes(item)), field);
}

function validateLocations(value: unknown) {
  check(Array.isArray(value) && value.length > 0 && value.length <= 20, 'location');
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string') {
      check(choices.location.includes(item), 'location');
      const key = `legacy:${item.trim().toLocaleLowerCase('en-IN')}`;
      check(!seen.has(key), 'location');
      seen.add(key);
      continue;
    }
    check(record(item) && Object.keys(item).every(key => ['countryCode', 'state', 'city'].includes(key)), 'location');
    const { countryCode, state, city } = item;
    check([countryCode, state, city].some(part => typeof part === 'string' && part.trim().length > 0), 'location');
    if (countryCode !== undefined) check(typeof countryCode === 'string' && /^[A-Z]{2}$/.test(countryCode), 'location');
    if (state !== undefined) check(typeof state === 'string' && state.trim().length > 0 && state.trim().length <= 100, 'location');
    if (city !== undefined) check(typeof city === 'string' && city.trim().length > 0 && city.trim().length <= 100, 'location');
    const key = JSON.stringify({ countryCode: countryCode?.trim().toUpperCase() ?? null, state: state?.trim().toLocaleLowerCase('en-IN') ?? null, city: city?.trim().toLocaleLowerCase('en-IN') ?? null });
    check(!seen.has(key), 'location');
    seen.add(key);
  }
}

const groups = {
  religionCommunity: ['religion', 'community'],
  familyPreferences: ['familyType', 'familyValues'],
  lifestyle: ['dietPreference', 'smoking', 'alcohol'],
} as const;

function validateCriterion(key: string, value: unknown) {
  if (key === 'age' || key === 'height') {
    check(record(value) && Object.keys(value).length > 0, key);
    for (const [bound, number] of Object.entries(value)) {
      check(['min', 'max'].includes(bound) && typeof number === 'number' && Number.isInteger(number)
        && (key === 'age' ? number >= 18 && number <= 100 : number > 0 && number <= 2147483647), key);
    }
    check(value.min === undefined || value.max === undefined || Number(value.min) <= Number(value.max), key);
    return;
  }
  if (key === 'motherTongue') return selections(value, 'motherTongues');
  if (key === 'location') return validateLocations(value);
  if (key === 'education' || key === 'profession') return selections(value, key);
  check(Object.hasOwn(groups, key) && record(value) && Object.keys(value).length > 0, key);
  const fields: readonly string[] = groups[key as keyof typeof groups];
  for (const field of Object.keys(value)) {
    check(fields.includes(field), key);
    selections(value[field], field as keyof typeof catalogue);
  }
  if (key === 'religionCommunity' && value.community) {
    const religions = value.religion;
    check(Array.isArray(religions) && (value.community as string[]).every(code =>
      code === 'OTHER' || religions.some(religion => communities[religion].includes(code))), key);
  }
}

export function validatePreferences(values: Record<string, unknown>, modes: Record<string, unknown>) {
  for (const key of new Set([...Object.keys(values), ...Object.keys(modes)])) {
    check(Object.hasOwn(values, key) && Object.hasOwn(modes, key)
      && (modes[key] === 'REQUIRED' || modes[key] === 'PREFERRED'), key);
    validateCriterion(key, values[key]);
  }
}

export function validateLanguages(value: unknown) {
  check(Array.isArray(value) && value.length <= catalogue.motherTongues.length, 'motherTongues');
  const seen = new Set<string>();
  let primary = false;
  for (const item of value) {
    check(record(item) && Object.keys(item).every(key => key === 'code' || key === 'primary')
      && typeof item.code === 'string' && catalogue.motherTongues.includes(item.code)
      && !seen.has(item.code) && (item.primary === undefined || typeof item.primary === 'boolean')
      && !(primary && item.primary), 'motherTongues');
    seen.add(item.code);
    if (item.primary) primary = true;
  }
}

export function validateCommunity(religion?: string | null, community?: string | null) {
  if (community) check(religion && (community === 'OTHER' || communities[religion]?.includes(community)), 'community');
}
