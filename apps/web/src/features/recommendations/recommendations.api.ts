import type { PublicProfileSummary } from '../landing/landing.types';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');

export interface RecommendationEntry {
  profile: PublicProfileSummary;
  preferenceAlignment: { score: number | null; compared: number; configured: number; coveragePercent: number | null; limitedInformation: boolean; reasons: string[] };
}
export interface RecommendationResult { data: RecommendationEntry[]; meta: { page: number; pageSize: number; totalItems: number; totalPages: number } }
export class RecommendationsApiError extends Error {
  constructor(readonly status: number) { super('Recommendations could not be loaded.'); this.name = 'RecommendationsApiError'; }
}

export async function getRecommendations(page = 1, pageSize = 12, signal?: AbortSignal): Promise<RecommendationResult> {
  const response = await fetch(`${API_BASE_URL}/member/recommendations?page=${page}&pageSize=${pageSize}`, { credentials: 'include', headers: { Accept: 'application/json' }, signal });
  if (!response.ok) throw new RecommendationsApiError(response.status);
  return response.json() as Promise<RecommendationResult>;
}
