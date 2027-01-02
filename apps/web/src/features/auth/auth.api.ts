import type { ProfileGender } from '../profiles/profile.types';
import { AuthApiError } from './auth-errors';
export { AuthApiError, authErrorMessage } from './auth-errors';

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export type OtpPurpose = 'REGISTRATION' | 'LOGIN' | 'RECOVERY' | 'ENROLLMENT' | 'EMAIL_CHANGE';

export interface SignupProfile {
  displayName: string;
  gender: ProfileGender;
  genderDescription?: string;
  dateOfBirth: string;
}

export interface PasswordPilotPolicy {
  minPasswordLength: number;
  maxPasswordLength: number;
}

export async function checkMemberSession(signal?: AbortSignal): Promise<{ passwordPilot: boolean }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/session`, { credentials: 'include', cache: 'no-store', signal });
  } catch {
    throw new AuthApiError();
  }
  if (!response.ok) throw new AuthApiError(response.status);
  const result = await response.json() as { data?: { authenticated?: boolean; passwordPilot?: boolean } };
  if (result.data?.authenticated !== true) throw new AuthApiError(401);
  return { passwordPilot: result.data.passwordPilot === true };
}

export async function getPasswordPilotPolicy(signal: AbortSignal): Promise<PasswordPilotPolicy | null> {
  const response = await fetch(`${API_BASE_URL}/auth/password-pilot`, { signal, credentials: 'include' });
  if (response.status === 404) return null;
  if (!response.ok) throw new AuthApiError(response.status);
  const result = await response.json() as { data?: Partial<PasswordPilotPolicy> & { enabled?: boolean } };
  const { enabled, minPasswordLength, maxPasswordLength } = result.data ?? {};
  if (
    enabled !== true || typeof minPasswordLength !== 'number' || typeof maxPasswordLength !== 'number' ||
    !Number.isInteger(minPasswordLength) || !Number.isInteger(maxPasswordLength) ||
    minPasswordLength < 1 || maxPasswordLength < minPasswordLength
  ) throw new AuthApiError();
  return { minPasswordLength, maxPasswordLength };
}

type PasswordCredentials = ({ email: string } | { mobileNumber: string }) & {
  password: string;
  signupProfile?: SignupProfile;
};

export async function submitPasswordCredentials(mode: 'register' | 'login', credentials: PasswordCredentials) {
  const response = await fetch(`${API_BASE_URL}/auth/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify(credentials),
  }).catch(() => { throw new Error('Could not reach Wivaah. Check that the API is running.'); });

  if (response.ok) return;
  if (response.status === 429) {
    const retryAfter = Number(response.headers.get('Retry-After'));
    const minutes = Math.max(1, Math.ceil(retryAfter / 60));
    throw new Error(retryAfter > 0
      ? `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`
      : 'Too many attempts. Please try again later.');
  }
  if (response.status === 400 && mode === 'register') {
    const error = await response.json().catch(() => null) as { message?: string } | null;
    if (typeof error?.message === 'string') throw new Error(error.message);
  }
  if (response.status === 400 || response.status === 401) {
    throw new Error(mode === 'login' ? 'Could not sign in with those details.' : 'Check your signup details and try again.');
  }
  throw new Error('Password access is unavailable right now. Please try again later.');
}

export async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, { credentials: 'include' });
  if (!response.ok) throw new AuthApiError(response.status);
  const result = await response.json() as { data: { csrfToken: string } };
  return result.data.csrfToken;
}

export async function signOut(allDevices: boolean) {
  const csrfToken = await getCsrfToken();
  const response = await fetch(`${API_BASE_URL}/auth/${allDevices ? 'logout-all' : 'logout'}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken },
  });
  if (!response.ok) throw new AuthApiError(response.status);
}

export async function requestEmailOtp(
  email: string,
  purpose: OtpPurpose,
  action: 'request' | 'resend' = 'request',
): Promise<string | undefined> {
  const response = await fetch(`${API_BASE_URL}/auth/otp/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, purpose }),
  }).catch(() => {
    throw new AuthApiError();
  });

  if (!response.ok) throw new AuthApiError(response.status);
  const result = await response.json() as { meta?: { localCode?: string } };
  return import.meta.env.DEV ? result.meta?.localCode : undefined;
}

export async function verifyEmailOtp(email: string, purpose: OtpPurpose, code: string, signupProfile?: SignupProfile): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, purpose, code, signupProfile }),
  }).catch(() => {
    throw new AuthApiError();
  });

  if (!response.ok) throw new AuthApiError(response.status);
}

export async function registerVerifiedMember(input: { email: string; password: string; mobileNumber?: string; signupProfile: SignupProfile }) {
  const response = await fetch(`${API_BASE_URL}/auth/member/register`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  }).catch(() => { throw new AuthApiError(); });
  if (!response.ok) throw new AuthApiError(response.status);
}

export async function loginMember(identifier: { email: string } | { mobileNumber: string }, password: string) {
  const response = await fetch(`${API_BASE_URL}/auth/member/login`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ ...identifier, password }),
  }).catch(() => { throw new AuthApiError(); });
  if (!response.ok) throw new AuthApiError(response.status);
}

export async function completePasswordProof(action: 'recover' | 'enroll', password: string) {
  const response = await fetch(`${API_BASE_URL}/auth/member/${action}`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password }),
  }).catch(() => { throw new AuthApiError(); });
  if (!response.ok) throw new AuthApiError(response.status);
}

async function csrfHeaders(): Promise<Record<string, string>> {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, { credentials: 'include', cache: 'no-store' }).catch(() => { throw new AuthApiError(); });
  if (!response.ok) throw new AuthApiError(response.status);
  const result = await response.json() as { data?: { csrfToken?: string } };
  if (!result.data?.csrfToken) throw new AuthApiError();
  return { 'X-CSRF-Token': result.data.csrfToken };
}

export async function requestEmailAddition(email: string, currentPassword: string) {
  const headers = await csrfHeaders();
  const response = await fetch(`${API_BASE_URL}/auth/member/email/request`, {
    method: 'POST', credentials: 'include', headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, currentPassword }),
  }).catch(() => { throw new AuthApiError(); });
  if (!response.ok) throw new AuthApiError(response.status);
  const result = await response.json() as { meta?: { localCode?: string } };
  return import.meta.env.DEV ? result.meta?.localCode : undefined;
}

export async function confirmEmailAddition() {
  const headers = await csrfHeaders();
  const response = await fetch(`${API_BASE_URL}/auth/member/email/confirm`, {
    method: 'POST', credentials: 'include', headers: { ...headers, Accept: 'application/json' },
  }).catch(() => { throw new AuthApiError(); });
  if (!response.ok) throw new AuthApiError(response.status);
}
