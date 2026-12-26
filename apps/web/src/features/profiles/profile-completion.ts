import type { ProfileDraftFields } from './profile.types';

export const REQUIRED_PROFILE_FIELD_COUNT = 6;

export function requiredProfileFields(fields: ProfileDraftFields) {
  return [
    { label: 'Display name', complete: Boolean(fields.displayName?.trim()) },
    { label: 'Gender', complete: Boolean(fields.gender && (fields.gender !== 'SELF_DESCRIBED' || fields.genderDescription?.trim())) },
    { label: 'Date of birth', complete: Boolean(fields.dateOfBirth) },
    { label: 'Marital status', complete: Boolean(fields.maritalStatus && (fields.maritalStatus !== 'OTHER' || fields.maritalStatusDetails?.trim())) },
    { label: 'Country', complete: Boolean(fields.countryCode?.trim()) },
    { label: 'City', complete: Boolean(fields.city?.trim()) },
  ];
}

export function profileCompletion(fields: ProfileDraftFields) {
  const completed = requiredProfileFields(fields).filter((field) => field.complete).length;
  return { completed, required: REQUIRED_PROFILE_FIELD_COUNT, percent: Math.round(completed / REQUIRED_PROFILE_FIELD_COUNT * 100) };
}
