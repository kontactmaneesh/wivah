import { AuthApiError, getCsrfToken } from '../../auth/auth.api';
import type { PublicProfileSummary } from '../landing.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export interface InterestPreview {
  profile: PublicProfileSummary;
  senderPreview: PublicProfileSummary;
  ownContacts: { email: string | null; mobileNumber: string | null } | null;
  consentProof: string;
  action: 'SEND' | 'SENT' | 'RESPOND' | 'COOLDOWN';
  interestId?: string;
  resendAvailableAt?: string;
}
export interface ContactPreview { ownContacts: { email: string | null; mobileNumber: string | null } | null; consentProof: string; action: 'ACCEPT' | 'CONSENT'; }
export interface InterestListEntry {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
  createdAt: string;
  summary?: PublicProfileSummary;
  unavailable?: boolean;
  resendAvailableAt?: string;
  ownConsent?: boolean;
  counterpartConsent?: boolean;
  canViewContacts?: boolean;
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

export async function sendInterest(recipientProfileId: string, consentProof: string): Promise<void> {
  let csrfToken: string;
  try { csrfToken = await getCsrfToken(); }
  catch (error) { throw new InterestApiError(error instanceof AuthApiError ? error.status ?? 0 : 0); }
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/interests`, {
      method: 'POST', credentials: 'include', cache: 'no-store',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ recipientProfileId, consentProof }),
    });
  } catch { throw new InterestApiError(0); }
  if (!response.ok) throw new InterestApiError(response.status);
}

async function updateInterest(id: string, action: 'accept' | 'reject' | 'withdraw' | 'contact-consent', consentProof?: string) {
  let csrfToken: string;
  try { csrfToken = await getCsrfToken(); }
  catch (error) { throw new InterestApiError(error instanceof AuthApiError ? error.status ?? 0 : 0); }
  const response = await fetch(`${API_BASE_URL}/interests/${encodeURIComponent(id)}/${action}`, {
    method: 'POST', credentials: 'include', cache: 'no-store',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: consentProof ? JSON.stringify({ consentProof }) : undefined,
  });
  if (!response.ok) throw new InterestApiError(response.status);
}

export const acceptInterest = (id: string, consentProof: string) => updateInterest(id, 'accept', consentProof);
export const rejectInterest = (id: string) => updateInterest(id, 'reject');
export const withdrawInterest = (id: string) => updateInterest(id, 'withdraw');

export async function getContactPreview(id: string): Promise<ContactPreview> {
  const response = await fetch(`${API_BASE_URL}/interests/${encodeURIComponent(id)}/contact-preview`, { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!response.ok) throw new InterestApiError(response.status);
  return (await response.json() as { data: ContactPreview }).data;
}

export async function grantContactConsent(id: string, consentProof: string): Promise<void> {
  await updateInterest(id, 'contact-consent', consentProof);
}

export async function getContactDetails(id: string): Promise<{ email: string | null; mobileNumber: string | null }> {
  const response = await fetch(`${API_BASE_URL}/interests/${encodeURIComponent(id)}/contact-details`, { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!response.ok) throw new InterestApiError(response.status);
  return (await response.json() as { data: { email: string | null; mobileNumber: string | null } }).data;
}

export async function getInterests(direction: 'sent' | 'received', signal?: AbortSignal): Promise<InterestList> {
  const response = await fetch(`${API_BASE_URL}/interests/${direction}?page=1`, {
    credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' }, signal,
  });
  if (!response.ok) throw new InterestApiError(response.status);
  return response.json() as Promise<InterestList>;
}

export async function getInterestNotificationEntry(id: string, signal?: AbortSignal): Promise<{ data: InterestListEntry; meta: { direction: 'sent' | 'received' } }> {
  const response = await fetch(`${API_BASE_URL}/interests/${encodeURIComponent(id)}/notification-entry`, { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' }, signal });
  if (!response.ok) throw new InterestApiError(response.status);
  return response.json() as Promise<{ data: InterestListEntry; meta: { direction: 'sent' | 'received' } }>;
}
