import { AuthApiError, getCsrfToken } from '../auth/auth.api';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');
export interface ProfilePhoto { id: string; processing: string; moderation: string | null; guest: boolean; position: number; reason: string | null }
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    const headers = new Headers(init.headers); headers.set('Accept', 'application/json');
    if (init.method && init.method !== 'GET') headers.set('X-CSRF-Token', await getCsrfToken());
    const response = await fetch(`${API}${path}`, { ...init, headers, credentials: 'include' });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { message?: string };
      throw new Error(body.message || (response.status === 401 ? 'Sign in to manage photos.' : 'Photo request failed. Try again.'));
    }
    if (response.status === 204 || response.headers.get('content-length') === '0') return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  } catch (error) {
    if (error instanceof AuthApiError) throw new Error('Sign in to manage photos.');
    if (error instanceof Error) throw error;
    throw new Error('The photo service could not be reached. Check that the API is running.');
  }
}
export const listPhotos = (profile: string) => request<ProfilePhoto[]>(`/photos/mine/${encodeURIComponent(profile)}`);
export const reservePhoto = (profile: string, file: File, guest: boolean) => request<{id:string;url:string|null}>(`/photos/mine/${encodeURIComponent(profile)}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({size:file.size,type:file.type,guest}) });
export async function confirmPhoto(id: string, file: File, url: string | null, onProgress: (percent: number) => void, signal: AbortSignal) {
  if (url) {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest(); xhr.open('PUT', url); xhr.setRequestHeader('Content-Type', file.type); xhr.setRequestHeader('If-None-Match', '*');
      const cleanup = () => signal.removeEventListener('abort', abort);
      const abort = () => xhr.abort();
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
      xhr.onerror = () => { cleanup(); reject(new Error('Upload interrupted. Retry or choose the photo again.')); };
      xhr.onabort = () => { cleanup(); reject(new DOMException('Upload cancelled.', 'AbortError')); };
      xhr.onload = () => { cleanup(); xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Upload interrupted. Retry or choose the photo again.')); };
      signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) { abort(); return; }
      xhr.send(file);
    });
    await request<void>(`/photos/${id}/confirm`, {method:'POST',signal}); return;
  }
  onProgress(0);
  const form = new FormData(); form.append('photo',file);
  await request<void>(`/photos/${id}/confirm`, {method:'POST',body:form,signal}); onProgress(100);
}
export const managePhoto = (profile: string, id: string, action: string) => request<void>(`/photos/mine/${encodeURIComponent(profile)}/${id}`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});
export const ownerPhotoUrl = (id: string) => request<{url:string}>(`/photos/owner/${id}`);
