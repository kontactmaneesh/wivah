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
