import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validatePreferences } from '../src/profiles/matching-fields.ts';
import { preferenceOptions } from '../../web/src/features/profiles/preference-options.ts';

function validate(key, value) {
  validatePreferences({ [key]: value }, { [key]: 'PREFERRED' });
}

test('every selectable preference option is accepted by API validation', () => {
  for (const value of preferenceOptions.religions) validate('religionCommunity', { religion: [value] });
  for (const value of preferenceOptions.communities) {
    const religion = value === 'CATHOLIC' || value === 'ORTHODOX' ? 'CHRISTIAN' : value === 'SUNNI' || value === 'SHIA' ? 'MUSLIM' : 'HINDU';
    validate('religionCommunity', { religion: [religion], community: [value] });
  }
  for (const value of preferenceOptions.education) validate('education', [value]);
  for (const value of preferenceOptions.profession) validate('profession', [value]);
  for (const value of preferenceOptions.motherTongue) validate('motherTongue', [value]);
  for (const value of preferenceOptions.dietPreference) validate('lifestyle', { dietPreference: [value] });
  for (const value of preferenceOptions.smoking) validate('lifestyle', { smoking: [value] });
  for (const value of preferenceOptions.alcohol) validate('lifestyle', { alcohol: [value] });
  for (const value of preferenceOptions.familyType) validate('familyPreferences', { familyType: [value] });
  for (const value of preferenceOptions.familyValues) validate('familyPreferences', { familyValues: [value] });
  for (const value of preferenceOptions.locations) validate('location', [value]);
});

test('location accepts legacy cities and structured country, state and city choices', () => {
  assert.doesNotThrow(() => validate('location', ['Kochi']));
  assert.doesNotThrow(() => validate('location', [{ countryCode: 'IN' }, { countryCode: 'IN', state: 'Kerala' }, { countryCode: 'IN', state: 'Kerala', city: 'Kochi' }]));
  assert.throws(() => validate('location', [{ countryCode: 'India' }]));
  assert.throws(() => validate('location', [{ state: ' ' }]));
  assert.throws(() => validate('location', ['Not a catalogue city']));
});
