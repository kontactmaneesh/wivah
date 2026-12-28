import type { MemberProfileDraft, MemberProfilePreview, ProfileDraftFields } from './profile.types';
import { AuthApiError, getCsrfToken } from '../auth/auth.api';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export class ProfileApiError extends Error {
  constructor(readonly status: number, message: string, readonly fieldErrors: Partial<Record<keyof ProfileDraftFields, string>> = {}) {
    super(message);
    this.name = 'ProfileApiError';
  }
}

export function getMyProfiles(signal: AbortSignal) {
  return profileRequest<{ data: MemberProfileDraft[]; meta: { primaryProfileId?: string | null; passwordPilot?: boolean } }>('/profiles/me', { signal });
}

export async function getPrimaryProfile(signal: AbortSignal) {
  const { data, meta } = await getMyProfiles(signal);
  return {
    profile: data.find((profile) => profile.id === meta.primaryProfileId) ?? data[0] ?? null,
    passwordPilot: meta.passwordPilot === true,
  };
}

export async function createProfileDraft(): Promise<MemberProfileDraft> {
  const result = await profileRequest<{ data: MemberProfileDraft }>('/profiles', { method: 'POST' });
  return result.data;
}

export async function saveProfileDraft(profileId: string, fields: ProfileDraftFields): Promise<MemberProfileDraft> {
  const result = await profileRequest<{ data: MemberProfileDraft }>(`/profiles/${encodeURIComponent(profileId)}/draft`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
  return result.data;
}

export async function getProfilePreview(profileId: string, signal?: AbortSignal): Promise<MemberProfilePreview> {
  const result = await profileRequest<{ data: MemberProfilePreview }>(`/profiles/${encodeURIComponent(profileId)}/preview`, { signal });
  return result.data;
}

export async function submitProfileDraft(profile: MemberProfileDraft): Promise<MemberProfileDraft> {
  if (!profile.revision) throw new ProfileApiError(409, 'Your saved profile is unavailable. Refresh and try again.');
  const result = await profileRequest<{ data: MemberProfileDraft }>(`/profiles/${encodeURIComponent(profile.id)}/submit`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revisionId: profile.revision.id, revisionUpdatedAt: profile.revision.updatedAt }),
  });
  return result.data;
}

export async function startProfileCorrections(profileId: string): Promise<MemberProfileDraft> {
  const result = await profileRequest<{ data: MemberProfileDraft }>(`/profiles/${encodeURIComponent(profileId)}/corrections`, {
    method: 'POST',
  });
  return result.data;
}

async function profileRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers.set('X-CSRF-Token', await getCsrfToken());
    }
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      method,
      credentials: 'include',
      headers,
    });
  } catch (error) {
    if (error instanceof AuthApiError && error.status === 401) throw new ProfileApiError(401, 'Sign in to manage your profile.');
    throw new ProfileApiError(0, 'The profile service could not be reached. Check that the API is running.');
  }

  if (!response.ok) {
    let message = response.status === 401
      ? 'Sign in to manage your profile.'
      : 'We could not save your profile. Please try again.';
    const fieldErrors: Partial<Record<keyof ProfileDraftFields, string>> = {};
    try {
      const payload = await response.json() as { message?: string | string[] | { message?: string; fields?: string[] }; fields?: string[] };
      if (response.status !== 401 && typeof payload.message === 'string') message = payload.message;
      if (Array.isArray(payload.message)) {
        message = payload.message.join(' ');
        const fields: (keyof ProfileDraftFields)[] = [
          'displayName', 'gender', 'genderDescription', 'dateOfBirth', 'heightCm', 'preferredHeightMinCm', 'preferredHeightMaxCm', 'maritalStatus',
          'maritalStatusDetails', 'headline', 'aboutMe', 'countryCode', 'state', 'city',
          'highestQualification', 'profession',
        ];
        for (const field of fields) {
          const fieldMessage = payload.message.find((entry) => entry.startsWith(`${field} `));
          if (fieldMessage) fieldErrors[field] = fieldMessage.slice(field.length).trim();
        }
      }
      if ((payload.fields || (payload.message && typeof payload.message === 'object' && !Array.isArray(payload.message))) && typeof payload.message !== 'string' && !Array.isArray(payload.message)) {
        const structured = (typeof payload.message === 'object' && payload.message ? payload.message : {}) as { message?: string; fields?: string[] };
        if (structured.message) message = structured.message;
        const labels: Partial<Record<keyof ProfileDraftFields, string>> = {
          displayName: 'Add a display name with at least two characters.',
          gender: 'Select a gender and complete its description when needed.',
          genderDescription: 'Add the gender description.',
          dateOfBirth: 'Enter a valid date of birth. The profile subject must be at least 18.',
          maritalStatus: 'Select a marital status and add details when needed.',
          maritalStatusDetails: 'Add the marital status details.',
          countryCode: 'Select a country.',
          city: 'Add a city.',
          heightCm: 'Enter a positive whole number of centimetres.',
          preferredHeightMinCm: 'Enter a positive whole number of centimetres.',
          preferredHeightMaxCm: 'Enter a positive whole number at least as large as the preferred minimum.',
        };
        for (const field of payload.fields ?? structured.fields ?? []) {
          if (field in labels) fieldErrors[field as keyof ProfileDraftFields] = labels[field as keyof ProfileDraftFields];
        }
      }
    } catch {
      // Keep the safe fallback when the server response is not JSON.
    }
    throw new ProfileApiError(response.status, message, fieldErrors);
  }

  return response.json() as Promise<T>;
}
