import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatePreferenceScore, freshnessPoints, recommendationCriteria } from '../src/profiles/recommendation-scoring.ts';

const now = new Date('2026-12-29T12:00:00.000Z');
const candidate = {
  dateOfBirth: new Date('1994-06-02T00:00:00.000Z'), countryCode: 'IN', state: 'Kerala', city: 'Kochi', religion: 'HINDU', community: 'NAIR',
  motherTongues: [{ code: 'ML', primary: true }], highestQualification: 'MBA', profession: 'Architect',
  familyType: 'JOINT', familyValues: 'MODERATE', dietPreference: 'VEGAN', smoking: 'NO', alcohol: 'NO', heightCm: 170,
};
const allVisible = new Set(['BASIC_INFORMATION','LOCATION','RELIGION_COMMUNITY','EDUCATION','CAREER','FAMILY_DETAILS','LIFESTYLE']);
const publishedAt = new Date('2026-12-29T12:00:00.000Z');

test('approved category weights total 100 and remain in approved order', () => {
  assert.deepEqual(recommendationCriteria.map(({ key, weight }) => [key, weight]), [
    ['age',20],['location',15],['religionCommunity',15],['education',10],['profession',10],
    ['motherTongue',10],['lifestyle',10],['familyPreferences',5],['height',5],
  ]);
  assert.equal(recommendationCriteria.reduce((total, criterion) => total + criterion.weight, 0), 100);
});

test('normalises comparable age and location weights while omitting inaccessible height', () => {
  const result = calculatePreferenceScore({
    preferences: { age: { min: 30, max: 35 }, location: ['Mumbai'], height: { min: 160 } },
    modes: { age: 'PREFERRED', location: 'PREFERRED', height: 'PREFERRED' },
    candidate, candidateVisibleSections: allVisible, publishedAt: new Date(now.getTime() - 3 * 24 * 60 * 60_000), now,
  });
  assert.equal(result.score, 57);
  assert.equal(result.compared, 2);
  assert.equal(result.configured, 3);
  assert.equal(result.coveragePercent, 67);
  assert.deepEqual(result.reasons, ['Matches your age preferences']);
});

test('marks one-of-nine evidence as limited even when its alignment is 100 percent', () => {
  const preferences = Object.fromEntries(recommendationCriteria.map(({ key }) => [key, key === 'age' ? { min: 30, max: 35 } : { min: 18, max: 100 }]));
  const modes = Object.fromEntries(recommendationCriteria.map(({ key }) => [key, 'PREFERRED']));
  const result = calculatePreferenceScore({ preferences, modes, candidate, candidateVisibleSections: new Set(['BASIC_INFORMATION']), publishedAt, now });
  assert.equal(result.score, 100);
  assert.equal(result.compared, 1);
  assert.equal(result.configured, 9);
  assert.equal(result.coveragePercent, 11);
  assert.equal(result.limitedInformation, true);
});

test('omits score and freshness when there is no comparable evidence', () => {
  const result = calculatePreferenceScore({
    preferences: { height: { min: 160 } }, modes: { height: 'PREFERRED' }, candidate,
    candidateVisibleSections: allVisible, publishedAt, now,
  });
  assert.equal(result.score, null);
  assert.equal(result.unroundedScore, null);
  assert.equal(result.freshnessBonus, 0);
});

test('a required preference excludes both a mismatch and an unavailable fact', () => {
  const mismatch = calculatePreferenceScore({ preferences: { location: ['Mumbai'] }, modes: { location: 'REQUIRED' }, candidate, candidateVisibleSections: allVisible, publishedAt, now });
  const hidden = calculatePreferenceScore({ preferences: { religionCommunity: { religion: ['HINDU'] } }, modes: { religionCommunity: 'REQUIRED' }, candidate, candidateVisibleSections: new Set(['BASIC_INFORMATION']), publishedAt, now });
  assert.equal(mismatch.excluded, true);
  assert.equal(hidden.excluded, true);
});

test('location Required preferences match at country, state and city specificity', () => {
  for (const location of [{ countryCode: 'IN' }, { countryCode: 'IN', state: 'Kerala' }, { countryCode: 'IN', state: 'Kerala', city: 'Kochi' }]) {
    const result = calculatePreferenceScore({ preferences: { location: [location] }, modes: { location: 'REQUIRED' }, candidate, candidateVisibleSections: allVisible, publishedAt, now });
    assert.equal(result.excluded, false, JSON.stringify(location));
    assert.equal(result.score, 100);
  }
  for (const location of [{ countryCode: 'US' }, { countryCode: 'IN', state: 'Tamil Nadu' }, { countryCode: 'IN', state: 'Kerala', city: 'Thiruvananthapuram' }]) {
    const result = calculatePreferenceScore({ preferences: { location: [location] }, modes: { location: 'REQUIRED' }, candidate, candidateVisibleSections: allVisible, publishedAt, now });
    assert.equal(result.excluded, true, JSON.stringify(location));
  }
  const unknown = calculatePreferenceScore({ preferences: { location: [{ countryCode: 'IN', state: 'Kerala' }] }, modes: { location: 'REQUIRED' }, candidate: { ...candidate, state: null }, candidateVisibleSections: allVisible, publishedAt, now });
  assert.equal(unknown.excluded, true);
});

test('location Preferred preferences score any matching specificity and retain legacy city choices', () => {
  for (const location of [{ countryCode: 'IN' }, { countryCode: 'IN', state: 'Kerala' }, { countryCode: 'IN', state: 'Kerala', city: 'Kochi' }, 'Kochi']) {
    const result = calculatePreferenceScore({ preferences: { location: [location] }, modes: { location: 'PREFERRED' }, candidate, candidateVisibleSections: allVisible, publishedAt, now });
    assert.equal(result.score, 100, JSON.stringify(location));
  }
  const mismatch = calculatePreferenceScore({ preferences: { location: [{ countryCode: 'IN', state: 'Tamil Nadu' }] }, modes: { location: 'PREFERRED' }, candidate, candidateVisibleSections: allVisible, publishedAt, now });
  assert.equal(mismatch.score, 3);
});

test('freshness bonus changes at exact successive 24-hour boundaries and score caps at 100', () => {
  const day = 24 * 60 * 60_000;
  const publication = new Date(now.getTime() - 1);
  assert.equal(freshnessPoints(publication, now), 3);
  assert.equal(freshnessPoints(new Date(now.getTime() - day), now), 2);
  assert.equal(freshnessPoints(new Date(now.getTime() - 2 * day), now), 1);
  assert.equal(freshnessPoints(new Date(now.getTime() - 3 * day), now), 0);
  const result = calculatePreferenceScore({ preferences: { age: { min: 30, max: 35 } }, modes: { age: 'PREFERRED' }, candidate, candidateVisibleSections: allVisible, publishedAt: publication, now });
  assert.equal(result.score, 100);
  assert.equal(result.unroundedScore, 100);
});
