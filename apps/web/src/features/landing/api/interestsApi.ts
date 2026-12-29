import { AuthApiError, getCsrfToken } from '../../auth/auth.api';
import type { PublicProfileSummary } from '../landing.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export interface InterestPreview {
  profile: PublicProfileSummary;
  senderPreview: PublicProfileSummary;
  action: 'SEND' | 'SENT' | 'RESPOND' | 'COOLDOWN';
  interestId?: string;
  resendAvailableAt?: string;
}
export interface InterestListEntry {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
  createdAt: string;
  summary?: PublicProfileSummary;
  unavailable?: boolean;
  resendAvailableAt?: string;
}
export interface InterestList {
  data: InterestListEntry[];
  meta: { page: number; pageSize: number; totalItems: number; totalPages: number; pendingReceivedCount: number };
}

export function formatInterestDeadline(value: string): string {
  const deadline = new Date(value);
  if (!Number.isFinite(deadline.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(deadline);
}

export class InterestApiError extends Error {
  constructor(readonly status: number) { super('Interest request failed'); }
}

export async function getInterestPreview(profileId: string, signal?: AbortSignal): Promise<InterestPreview> {
  const response = await fetch(`${API_BASE_URL}/interests/preview/${encodeURIComponent(profileId)}`, {
    credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' }, signal,
  });
  if (!response.ok) throw new InterestApiError(response.status);
  return (await response.json() as { data: InterestPreview }).data;
}

export async function sendInterest(recipientProfileId: string): Promise<void> {
  let csrfToken: string;
  try { csrfToken = await getCsrfToken(); }
  catch (error) { throw new InterestApiError(error instanceof AuthApiError ? error.status ?? 0 : 0); }
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/interests`, {
      method: 'POST', credentials: 'include', cache: 'no-store',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ recipientProfileId }),
    });
  } catch { throw new InterestApiError(0); }
  if (!response.ok) throw new InterestApiError(response.status);
}

async function updateInterest(id: string, action: 'accept' | 'reject' | 'withdraw') {
  let csrfToken: string;
  try { csrfToken = await getCsrfToken(); }
  catch (error) { throw new InterestApiError(error instanceof AuthApiError ? error.status ?? 0 : 0); }
  const response = await fetch(`${API_BASE_URL}/interests/${encodeURIComponent(id)}/${action}`, {
    method: 'POST', credentials: 'include', cache: 'no-store',
    headers: { Accept: 'application/json', 'X-CSRF-Token': csrfToken },
  });
  if (!response.ok) throw new InterestApiError(response.status);
}

export const acceptInterest = (id: string) => updateInterest(id, 'accept');
export const rejectInterest = (id: string) => updateInterest(id, 'reject');
export const withdrawInterest = (id: string) => updateInterest(id, 'withdraw');

export async function getInterests(direction: 'sent' | 'received', signal?: AbortSignal): Promise<InterestList> {
  const response = await fetch(`${API_BASE_URL}/interests/${direction}?page=1`, {
    credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' }, signal,
  });
  if (!response.ok) throw new InterestApiError(response.status);
  return response.json() as Promise<InterestList>;
}
