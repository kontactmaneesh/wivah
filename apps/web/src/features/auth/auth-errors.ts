export class AuthApiError extends Error {
  readonly status?: number;

  constructor(status?: number) {
    super('Authentication request failed');
    this.name = 'AuthApiError';
    this.status = status;
  }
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
    return 'Could not connect to Wivaah. Check that the API is running, then try again.';
  }

  return action === 'request'
    ? 'We could not request a verification code. Please try again.'
    : 'We could not verify that code. Please try again.';
}
