import test from 'node:test';
import assert from 'node:assert/strict';
import { profileCompletion, requiredProfileFields } from '../src/features/profiles/profile-completion.ts';
import type { ProfileDraftFields } from '../src/features/profiles/profile.types.ts';

const emptyFields: ProfileDraftFields = {
  displayName: null,
  gender: null,
  genderDescription: null,
  dateOfBirth: null,
  heightCm: null,
  preferredHeightMinCm: null,
  preferredHeightMaxCm: null,
  maritalStatus: null,
  maritalStatusDetails: null,
  headline: null,
  aboutMe: null,
  countryCode: null,
  state: null,
  city: null,
  highestQualification: null,
  profession: null,
};

test('a new profile starts at 0 of 6 required fields', () => {
  assert.deepEqual(profileCompletion(emptyFields), { completed: 0, required: 6, percent: 0 });
});

test('signup basics start at 3 of 6 required fields', () => {
  const fields: ProfileDraftFields = {
    ...emptyFields,
    displayName: 'Rahul Sharma',
    gender: 'MAN',
    dateOfBirth: '1990-07-07',
  };

  assert.deepEqual(profileCompletion(fields), { completed: 3, required: 6, percent: 50 });
});

test('six required profile fields produce 6 of 6 completion', () => {
  const fields: ProfileDraftFields = {
    ...emptyFields,
    displayName: 'Rahul Sharma',
    gender: 'MAN',
    dateOfBirth: '1990-07-07',
    maritalStatus: 'NEVER_MARRIED',
    countryCode: 'IN',
    city: 'Bengaluru',
  };

  assert.deepEqual(profileCompletion(fields), { completed: 6, required: 6, percent: 100 });
});

test('optional personal and preferred heights do not affect required completion', () => {
  const fields: ProfileDraftFields = {
    ...emptyFields,
    displayName: 'Rahul Sharma',
    gender: 'MAN',
    dateOfBirth: '1990-07-07',
    maritalStatus: 'NEVER_MARRIED',
    countryCode: 'IN',
    city: 'Bengaluru',
    heightCm: 172,
    preferredHeightMinCm: 155,
    preferredHeightMaxCm: 185,
  };

  assert.deepEqual(profileCompletion(fields), { completed: 6, required: 6, percent: 100 });
});

test('self-described gender and other marital status need their explanations', () => {
  const fields: ProfileDraftFields = {
    ...emptyFields,
    displayName: 'Rahul Sharma',
    gender: 'SELF_DESCRIBED',
    dateOfBirth: '1990-07-07',
    maritalStatus: 'OTHER',
    countryCode: 'IN',
    city: 'Bengaluru',
  };

  assert.deepEqual(profileCompletion(fields), { completed: 4, required: 6, percent: 67 });
  assert.deepEqual(requiredProfileFields(fields).filter((field) => !field.complete).map((field) => field.label), ['Gender', 'Marital status']);
  assert.deepEqual(profileCompletion({ ...fields, genderDescription: 'Man', maritalStatusDetails: 'Annulled' }), { completed: 6, required: 6, percent: 100 });
});
