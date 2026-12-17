import type { MemberProfileDraft, ProfileDraftFields } from './profile.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export class ProfileApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ProfileApiError';
  }
}

let csrfToken: string | null = null;

function loadMyProfiles(signal: AbortSignal) {
  return profileRequest<{ data: MemberProfileDraft[]; meta: { primaryProfileId?: string | null } }>('/profiles/me', { signal });
}

export async function getMyProfiles(signal: AbortSignal): Promise<MemberProfileDraft[]> {
  const result = await loadMyProfiles(signal);
  return result.data;
}

export async function getPrimaryProfile(signal: AbortSignal): Promise<MemberProfileDraft | null> {
  const { data, meta } = await loadMyProfiles(signal);
  return data.find((profile) => profile.id === meta.primaryProfileId) ?? data[0] ?? null;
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

async function profileRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      csrfToken ??= await loadCsrfToken();
      headers.set('X-CSRF-Token', csrfToken);
    }
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      method,
      credentials: 'include',
      headers,
    });
  } catch (error) {
    if (error instanceof ProfileApiError) throw error;
    throw new ProfileApiError(0, 'The profile service could not be reached. Check that the API is running.');
  }

  if (!response.ok) {
    let message = response.status === 401
      ? 'Sign in with a verified email to manage a profile.'
      : 'We could not save your profile. Please try again.';
    try {
      const payload = await response.json() as { message?: string | string[] };
      if (response.status !== 401 && typeof payload.message === 'string') message = payload.message;
    } catch {
      // Keep the safe fallback when the server response is not JSON.
    }
    throw new ProfileApiError(response.status, message);
  }

  return response.json() as Promise<T>;
}

async function loadCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new ProfileApiError(response.status, 'Could not prepare a secure profile request. Please sign in again.');
  const result = await response.json() as { data: { csrfToken: string } };
  return result.data.csrfToken;
}
