const API = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');
export type AdminProfile = { id: string; status: string; visibility: string; updatedAt: string; isResubmission: boolean; createdBy: { id: string; email: string | null }; revisions: Array<{ id: string; revisionNumber: number; status: string; submittedAt: string | null; displayName: string | null; city: string | null; gender: string | null }> };
export type AdminDecision = { id: string; decision: string; reason: string | null; createdAt: string; actorUserId: string; revisionId: string; revision: { id: string; revisionNumber: number } };
export type AdminDetail = { id: string; status: string; createdByUserId: string; createdBy: { email: string | null }; isResubmission: boolean; previousDecision: AdminDecision | null; revisions: Array<Record<string, unknown> & { id: string; revisionNumber: number; status: string }>; adminDecisions: AdminDecision[] };
export type AdminPhoto = { id: string; revision: { displayName: string | null } };
export class AdminApiError extends Error { constructor(readonly status: number, message: string) { super(message); } }

async function request<T>(path: string, init: RequestInit = {}, csrfProtected = true): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers); headers.set('Accept', 'application/json');
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    headers.set('Content-Type', 'application/json');
    if (csrfProtected) {
      const csrfResponse = await fetch(`${API}/admin/auth/csrf`, { credentials: 'include', cache: 'no-store' });
      if (!csrfResponse.ok) throw new AdminApiError(csrfResponse.status, 'Admin session could not be verified. Sign in again.');
      const csrfPayload = await csrfResponse.json() as { data: { csrfToken: string } };
      headers.set('X-CSRF-Token', csrfPayload.data.csrfToken);
    }
  }
  const response = await fetch(`${API}${path}`, { ...init, method, headers, credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { message?: string };
    throw new AdminApiError(response.status, payload.message || 'Admin request failed. Try again.');
  }
  if (response.status === 204 || response.headers.get('content-length') === '0') return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
export const adminApi = {
  login: (email: string, password: string) => request('/admin/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, false),
  session: () => request('/admin/auth/session'),
  logout: () => request<void>('/admin/auth/logout', { method: 'POST' }),
  profiles: (status: string | null, page: number) => request<{ data: AdminProfile[]; meta: { page: number; pageSize: number; totalItems: number; totalPages: number } }>(`/admin/profiles?page=${page}&pageSize=20${status ? `&status=${encodeURIComponent(status)}` : ''}`),
  detail: (id: string) => request<{ data: AdminDetail }>(`/admin/profiles/${encodeURIComponent(id)}`),
  decide: (id: string, revisionId: string, decision: string, reason?: string) => request(`/admin/profiles/${encodeURIComponent(id)}/decision`, { method: 'POST', body: JSON.stringify({ revisionId, decision, ...(reason ? { reason } : {}) }) }),
  photos: () => request<AdminPhoto[]>('/admin/photos'),
  photo: (id: string) => request<{url:string}>(`/admin/photos/${encodeURIComponent(id)}`),
  decidePhoto: (id: string, decision: string, reason?: string) => request<void>(`/admin/photos/${encodeURIComponent(id)}`, {method:'POST',body:JSON.stringify({decision,...(reason ? {reason} : {})})}),
};
