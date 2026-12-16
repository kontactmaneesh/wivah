import type { MockProfileFields } from './mockProfileData';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');
const PROFILE_PATH = '/dev/mock-member/profile';

export class MockProfileApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MockProfileApiError';
  }
}

export async function loadLocalMockProfile(signal?: AbortSignal): Promise<MockProfileFields | null> {
  const response = await request(PROFILE_PATH, { method: 'GET', signal });
  const result = await response.json() as { data: { fields: MockProfileFields | null } };
  return result.data.fields;
}

export async function saveLocalMockProfile(fields: MockProfileFields): Promise<MockProfileFields> {
  const response = await request(PROFILE_PATH, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  const result = await response.json() as { data: { fields: MockProfileFields } };
  return result.data.fields;
}

async function request(path: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'omit',
      cache: 'no-store',
      headers: { Accept: 'application/json', ...init.headers },
    });
  } catch {
    throw new MockProfileApiError('The local API is not reachable. Start the API and try again.');
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new MockProfileApiError('The local mock profile endpoint is disabled. Set NODE_ENV=development and LOCAL_MOCK_MEMBER_ENABLED=true in apps/api/.env, then restart the API.');
    }
    let message = 'Could not save the local mock profile. Check the API and database, then try again.';
    try {
      const payload = await response.json() as { message?: string | string[] };
      if (Array.isArray(payload.message)) message = payload.message.join(', ');
      else if (payload.message) message = payload.message;
    } catch {
      // Use the local-preview fallback message for a non-JSON error response.
    }
    throw new MockProfileApiError(message);
  }

  return response;
}
