export const recommendationCriteria = [
  { key: 'age', weight: 20, label: 'Age' },
  { key: 'location', weight: 15, label: 'Location' },
  { key: 'religionCommunity', weight: 15, label: 'Religion and community' },
  { key: 'education', weight: 10, label: 'Education' },
  { key: 'profession', weight: 10, label: 'Profession and career' },
  { key: 'motherTongue', weight: 10, label: 'Mother tongue' },
  { key: 'lifestyle', weight: 10, label: 'Lifestyle' },
  { key: 'familyPreferences', weight: 5, label: 'Family preferences' },
  { key: 'height', weight: 5, label: 'Height' },
] as const;

export type RecommendationCriterion = (typeof recommendationCriteria)[number]['key'];
export type PreferenceRecord = Record<string, unknown>;
export type PreferenceModeRecord = Record<string, unknown>;

export interface MatchFacts {
  dateOfBirth: Date | null;
  countryCode: string | null;
  state: string | null;
  city: string | null;
  religion: string | null;
  community: string | null;
  motherTongues: unknown;
  highestQualification: string | null;
  profession: string | null;
  familyType: string | null;
  familyValues: string | null;
  dietPreference: string | null;
  smoking: string | null;
  alcohol: string | null;
  heightCm: number | null;
}

export type VisibleSections = ReadonlySet<string>;

export interface ScoreResult {
  excluded: boolean;
  score: number | null;
  unroundedScore: number | null;
  freshnessBonus: number;
  compared: number;
  configured: number;
  coveragePercent: number | null;
  limitedInformation: boolean;
  reasons: string[];
}

const groupFields = {
  religionCommunity: { religion: 'religion', community: 'community' },
  lifestyle: { dietPreference: 'dietPreference', smoking: 'smoking', alcohol: 'alcohol' },
  familyPreferences: { familyType: 'familyType', familyValues: 'familyValues' },
} as const;

const sectionFor: Record<RecommendationCriterion, string> = {
  age: 'BASIC_INFORMATION',
  location: 'LOCATION',
  religionCommunity: 'RELIGION_COMMUNITY',
  education: 'EDUCATION',
  profession: 'CAREER',
  motherTongue: 'RELIGION_COMMUNITY',
  lifestyle: 'LIFESTYLE',
  familyPreferences: 'FAMILY_DETAILS',
  // Height has no approved member-visible section in the current privacy matrix.
  height: 'PHYSICAL_DETAILS',
};

export function calculatePreferenceScore(input: {
  preferences: PreferenceRecord;
  modes: PreferenceModeRecord;
  candidate: MatchFacts;
  candidateVisibleSections: VisibleSections;
  publishedAt: Date;
  now: Date;
}): ScoreResult {
  const configuredCriteria = recommendationCriteria.filter(({ key }) => populated(input.preferences[key]));
  let matchedWeight = 0;
  let comparedWeight = 0;
  let compared = 0;
  const matched: Array<{ key: RecommendationCriterion; weight: number; label: string }> = [];

  for (const criterion of configuredCriteria) {
    const mode = input.modes[criterion.key];
    const comparison = input.candidateVisibleSections.has(sectionFor[criterion.key])
      ? compare(criterion.key, input.preferences[criterion.key], input.candidate, input.now)
      : null;
    if (mode === 'REQUIRED' && comparison !== true) {
      return {
        excluded: true, score: null, unroundedScore: null, freshnessBonus: 0,
        compared, configured: configuredCriteria.length,
        coveragePercent: configuredCriteria.length ? Math.round(compared / configuredCriteria.length * 100) : null,
        limitedInformation: true, reasons: [],
      };
    }
    if (comparison === null) continue;
    compared += 1;
    comparedWeight += criterion.weight;
    if (comparison) {
      matchedWeight += criterion.weight;
      matched.push(criterion);
    }
  }

  const configured = configuredCriteria.length;
  const coveragePercent = configured ? Math.round(compared / configured * 100) : null;
  if (comparedWeight === 0) {
    return { excluded: false, score: null, unroundedScore: null, freshnessBonus: 0, compared, configured, coveragePercent, limitedInformation: true, reasons: [] };
  }

  const base = 100 * matchedWeight / comparedWeight;
  const freshnessBonus = freshnessPoints(input.publishedAt, input.now);
  const unroundedScore = Math.min(100, base + freshnessBonus);
  return {
    excluded: false,
    score: Math.round(unroundedScore),
    unroundedScore,
    freshnessBonus,
    compared,
    configured,
    coveragePercent,
    limitedInformation: compared / configured < 0.5,
    reasons: matched.sort((left, right) => right.weight - left.weight).slice(0, 3).map(({ label }) => `Matches your ${label.toLowerCase()} preferences`),
  };
}

export function meetsRequiredPreferences(input: {
  preferences: PreferenceRecord;
  modes: PreferenceModeRecord;
  candidate: MatchFacts;
  candidateVisibleSections: VisibleSections;
  now: Date;
}): boolean {
  return recommendationCriteria.filter(({ key }) => input.modes[key] === 'REQUIRED' && populated(input.preferences[key])).every(({ key }) => {
    const comparison = input.candidateVisibleSections.has(sectionFor[key])
      ? compare(key, input.preferences[key], input.candidate, input.now)
      : null;
    return comparison === true;
  });
}

export function freshnessPoints(publishedAt: Date, now: Date) {
  const age = Math.max(0, now.getTime() - publishedAt.getTime());
  if (age < 24 * 60 * 60_000) return 3;
  if (age < 48 * 60 * 60_000) return 2;
  if (age < 72 * 60 * 60_000) return 1;
  return 0;
}

function populated(value: unknown): boolean {
  if (value == null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.values(value).some(populated);
  return true;
}

function compare(key: RecommendationCriterion, preference: unknown, candidate: MatchFacts, now: Date): boolean | null {
  if (key === 'age') {
    if (!candidate.dateOfBirth) return null;
    const age = ageAt(candidate.dateOfBirth, now);
    return rangeMatches(preference, age);
  }
  if (key === 'height') {
    if (candidate.heightCm == null) return null;
    return rangeMatches(preference, candidate.heightCm);
  }
  if (key === 'location') return compareLocation(preference, candidate);
  if (key === 'education') return candidate.highestQualification ? listMatches(preference, candidate.highestQualification) : null;
  if (key === 'profession') return candidate.profession ? listMatches(preference, candidate.profession) : null;
  if (key === 'motherTongue') {
    const languages = Array.isArray(candidate.motherTongues)
      ? candidate.motherTongues.flatMap((item) => item && typeof item === 'object' && 'code' in item && typeof item.code === 'string' ? [item.code] : [])
      : [];
    return languages.length ? listMatches(preference, languages) : null;
  }
  const fields = groupFields[key];
  if (!isRecord(preference)) return null;
  const values = Object.entries(preference).filter(([, value]) => populated(value));
  if (!values.length) return null;
  let result = true;
  for (const [field, accepted] of values) {
    if (!(field in fields)) return null;
    const value = candidate[fields[field as keyof typeof fields] as keyof MatchFacts];
    if (typeof value !== 'string' || !value) return null;
    if (!listMatches(accepted, value)) result = false;
  }
  return result;
}

function compareLocation(preference: unknown, candidate: MatchFacts): boolean | null {
  if (!Array.isArray(preference) || preference.length === 0) return null;
  const choices = preference.map((item) => typeof item === 'string' ? { city: item } : isRecord(item) ? item : null);
  if (choices.some((item) => item === null)) return null;
  let unavailable = false;
  for (const choice of choices as Array<Record<string, unknown>>) {
    const specified = ['countryCode', 'state', 'city'].filter((key) => typeof choice[key] === 'string' && (choice[key] as string).trim().length > 0);
    if (!specified.length) continue;
    const actual: Record<string, string | null> = { countryCode: candidate.countryCode, state: candidate.state, city: candidate.city };
    if (specified.some((key) => !actual[key])) { unavailable = true; continue; }
    if (specified.every((key) => normalize(actual[key]!) === normalize((choice[key] as string)))) return true;
  }
  return unavailable ? null : false;
}

function rangeMatches(preference: unknown, value: number): boolean | null {
  if (!isRecord(preference)) return null;
  const hasMin = typeof preference.min === 'number';
  const hasMax = typeof preference.max === 'number';
  if (!hasMin && !hasMax) return null;
  return (!hasMin || value >= (preference.min as number)) && (!hasMax || value <= (preference.max as number));
}

function listMatches(preference: unknown, actual: string | string[]): boolean | null {
  if (!Array.isArray(preference) || !preference.every((item) => typeof item === 'string') || !preference.length) return null;
  const actualValues = (Array.isArray(actual) ? actual : [actual]).map(normalize);
  return preference.some((value) => actualValues.includes(normalize(value as string)));
}

function normalize(value: string) { return value.trim().toLocaleLowerCase('en-IN'); }
function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }

function ageAt(dateOfBirth: Date, now: Date) {
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  if (now.getUTCMonth() < dateOfBirth.getUTCMonth()
    || (now.getUTCMonth() === dateOfBirth.getUTCMonth() && now.getUTCDate() < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}
