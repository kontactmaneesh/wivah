import { AuthApiError, getCsrfToken } from '../auth/auth.api';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');
export type Notice = { id: string; type: string; action: string; title: string; summary: string; occurredAt: string; readAt: string | null };
type Result<T, M = Record<string, never>> = { data: T; meta: M };
type ListMeta = { catchUpPending: boolean; unreadCount: number; nextCursor: string | null };

async function request<T>(path: string, method = 'GET'): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (method !== 'GET') headers.set('X-CSRF-Token', await getCsrfToken());
  const response = await fetch(API + path, { method, headers, credentials: 'include', cache: 'no-store' });
  if (!response.ok) throw new AuthApiError(response.status);
  return response.json() as Promise<T>;
}

export const getNotifications = (filter: 'all' | 'unread' = 'all', cursor = '', limit = 20) =>
  request<Result<Notice[], ListMeta>>(`/notifications?filter=${filter}&limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
export const markNotificationRead = (id: string) => request<Result<{ unreadCount: number }>>(`/notifications/${encodeURIComponent(id)}/read`, 'POST');
export const markAllNotificationsRead = () => request<Result<{ unreadCount: number; updatedCount: number }>>('/notifications/read-all', 'POST');
export type NotificationTarget = { kind: 'profile'; profileId: string; section: string; superseded: boolean } | { kind: 'interest'; interestId: string; tab: 'sent' | 'received' };
export const resolveNotificationTarget = (id: string) => request<Result<NotificationTarget>>(`/notifications/${encodeURIComponent(id)}/target`);
