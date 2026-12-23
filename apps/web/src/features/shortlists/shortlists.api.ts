import { AuthApiError, getCsrfToken } from '../auth/auth.api';
import type { PublicProfileSearchMeta, PublicProfileSummary } from '../landing/landing.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export class ShortlistApiError extends Error {
  constructor(readonly status: number) { super('Shortlist request failed'); }
}

export interface ShortlistEntry {
  profileId: string;
  createdAt: string;
  available: boolean;
  summary: PublicProfileSummary | null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = init.method ?? 'GET';
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (method !== 'GET') {
    try { headers.set('X-CSRF-Token', await getCsrfToken()); }
    catch (error) { throw new ShortlistApiError(error instanceof AuthApiError ? error.status ?? 0 : 0); }
  }
  let response: Response;
  try { response = await fetch(`${API_BASE_URL}${path}`, { ...init, method, headers, credentials: 'include', cache: 'no-store' }); }
  catch { throw new ShortlistApiError(0); }
  if (!response.ok) throw new ShortlistApiError(response.status);
  return response.json() as Promise<T>;
}

export function getSavedIds(profileIds: string[], signal?: AbortSignal) {
  return request<{ data: { savedProfileIds: string[] } }>(`/shortlists/status?profileIds=${encodeURIComponent(profileIds.join(','))}`, { signal });
}
export function getShortlist(page: number, search: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page) });
  if (search.trim()) params.set('search', search.trim());
  return request<{ data: ShortlistEntry[]; meta: PublicProfileSearchMeta }>(`/shortlists?${params}`, { signal });
}
export function saveShortlist(profileId: string) {
  return request(`/shortlists`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profileId }) });
}
export function removeShortlist(profileId: string) {
  return request(`/shortlists/${encodeURIComponent(profileId)}`, { method: 'DELETE' });
}
