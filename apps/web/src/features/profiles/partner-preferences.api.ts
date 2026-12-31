import { AuthApiError, getCsrfToken } from '../auth/auth.api';
import { ProfileApiError } from './profile.api';

export type PreferenceMode = 'REQUIRED' | 'PREFERRED';
export type PreferenceValues = Record<string, unknown>;
export interface PartnerPreferences {
  profileId: string;
  version: number;
  values: PreferenceValues;
  modes: Record<string, PreferenceMode>;
  lookingFor: 'BRIDE' | 'GROOM' | null;
  lookingForConfirmedAt: string | null;
  suggestedLookingFor: 'BRIDE' | 'GROOM' | null;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export async function getPartnerPreferences(profileId: string, signal?: AbortSignal) {
  return request<PartnerPreferences>(profileId, { signal });
}

export async function confirmLookingFor(profileId: string, preferences: PartnerPreferences, lookingFor: 'BRIDE' | 'GROOM') {
  return request<PartnerPreferences>(profileId, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: preferences.version, lookingFor }) }, '/looking-for');
}

export async function savePartnerPreferences(profileId: string, preferences: PartnerPreferences) {
  return request<PartnerPreferences>(profileId, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: preferences.version, values: preferences.values, modes: preferences.modes }),
  });
}

async function request<T>(profileId: string, init: RequestInit = {}, suffix = ''): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (method === 'PUT') headers.set('X-CSRF-Token', await getCsrfToken());
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/profiles/${encodeURIComponent(profileId)}/partner-preferences${suffix}`, {
      ...init, method, headers, credentials: 'include',
    });
  } catch {
    throw new ProfileApiError(0, 'Partner preferences could not be reached. Check that the API is running.');
  }
  if (!response.ok) {
    let message = response.status === 401 ? 'Sign in to manage partner preferences.' : 'Partner preferences could not be saved.';
    try {
      const payload = await response.json() as { message?: string | { message?: string } };
      if (typeof payload.message === 'string') message = payload.message;
      else if (payload.message?.message) message = payload.message.message;
    } catch { /* Keep the safe fallback. */ }
    if (response.status === 401 && init.signal?.aborted) throw new DOMException('Aborted');
    if (response.status === 401 && !headers.has('X-CSRF-Token')) throw new AuthApiError(401);
    throw new ProfileApiError(response.status, message);
  }
  const payload = await response.json() as { data: T };
  return payload.data;
}
