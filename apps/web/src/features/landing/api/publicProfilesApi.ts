import type {
  GuestSearchFilters,
  PublicProfileSearchResult,
  PublicProfileSummary,
} from '../landing.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export class PublicProfilesApiError extends Error {
  constructor(readonly status: number) {
    super('Public profiles request failed');
    this.name = 'PublicProfilesApiError';
  }
}

export async function searchPublicProfiles(
  filters: GuestSearchFilters,
  page: number,
  signal: AbortSignal,
): Promise<PublicProfileSearchResult> {
  const params = new URLSearchParams({
    category: filters.category,
    page: String(page),
    pageSize: '8',
  });

  if (filters.ageRange) {
    const [minimumAge, maximumAge] = filters.ageRange.split('-');
    params.set('minAge', minimumAge.replace('+', ''));
    if (maximumAge) params.set('maxAge', maximumAge);
  }
  if (filters.city.trim()) params.set('city', filters.city.trim());
  if (filters.keyword.trim()) params.set('keyword', filters.keyword.trim());

  const response = await fetch(`${API_BASE_URL}/profiles/search?${params}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new PublicProfilesApiError(response.status);

  return response.json() as Promise<PublicProfileSearchResult>;
}

export async function searchMemberProfiles(filters: GuestSearchFilters, page: number, signal: AbortSignal): Promise<PublicProfileSearchResult> {
  const params = new URLSearchParams({ category: filters.category, page: String(page), pageSize: '8' });
  if (filters.ageRange) { const [min, max] = filters.ageRange.split('-'); params.set('minAge', min.replace('+', '')); if (max) params.set('maxAge', max); }
  if (filters.city.trim()) params.set('city', filters.city.trim());
  if (filters.keyword.trim()) params.set('keyword', filters.keyword.trim());
  const response = await fetch(`${API_BASE_URL}/member/profiles/search?${params}`, { credentials: 'include', headers: { Accept: 'application/json' }, signal });
  if (!response.ok) throw new PublicProfilesApiError(response.status);
  return response.json() as Promise<PublicProfileSearchResult>;
}

export async function getPublicProfileSummary(
  profileId: string,
  signal: AbortSignal,
): Promise<PublicProfileSummary> {
  const response = await fetch(`${API_BASE_URL}/profiles/${encodeURIComponent(profileId)}/public`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new PublicProfilesApiError(response.status);

  const result = (await response.json()) as { data: PublicProfileSummary };
  return result.data;
}

export async function getMemberProfileSummary(profileId: string, signal: AbortSignal): Promise<PublicProfileSummary> {
  const response = await fetch(`${API_BASE_URL}/member/profiles/${encodeURIComponent(profileId)}/summary`, { credentials: 'include', headers: { Accept: 'application/json' }, signal });
  if (!response.ok) throw new PublicProfilesApiError(response.status);
  const result = await response.json() as { data: PublicProfileSummary };
  return result.data;
}

export async function getPermittedPhotoUrl(profileId:string, photoId:string, viewer:'guest'|'member', signal?:AbortSignal) {
  const base = API_BASE_URL;
  const path = viewer === 'member' ? `/photos/member/${profileId}/${photoId}/display` : `/public/photos/${profileId}/${photoId}/display`;
  const response = await fetch(`${base}${path}`, {credentials:viewer==='member'?'include':'omit',headers:{Accept:'application/json'},signal});
  if (!response.ok) throw new PublicProfilesApiError(response.status);
  return (await response.json() as {url:string}).url;
}
