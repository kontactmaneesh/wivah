import type { ProfileGender } from '../profiles/profile.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export type OtpPurpose = 'REGISTRATION' | 'LOGIN';

export interface SignupProfile {
  displayName: string;
  gender: ProfileGender;
  genderDescription?: string;
  dateOfBirth: string;
}

export class AuthApiError extends Error {
  constructor(readonly status?: number) {
    super('Authentication request failed');
    this.name = 'AuthApiError';
  }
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
  }).catch(() => { throw new Error('Could not reach Wivah. Check that the API is running.'); });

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

export function authErrorMessage(error: unknown, action: 'request' | 'verify'): string {
  if (!(error instanceof AuthApiError)) {
    return 'Something went wrong. Please try again.';
  }

  if (error.status === 400 && action === 'verify') {
    return 'That code is invalid or expired. Check it and try again, or request a new code.';
  }
  if (error.status === 429) {
    return 'Too many attempts. Please wait a little while before trying again.';
  }
  if (error.status === 503) {
    return 'Email verification is temporarily unavailable. Please try again later.';
  }
  if (error.status === undefined) {
    return 'Could not connect to Wivah. Check that the API is running, then try again.';
  }

  return action === 'request'
    ? 'We could not request a verification code. Please try again.'
    : 'We could not verify that code. Please try again.';
}
