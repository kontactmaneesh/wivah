import { useEffect, useState } from 'react';
import { PublicProfilesApiError, searchPublicProfiles } from '../api/publicProfilesApi';
import type { GuestSearchFilters, PublicProfileSearchMeta, PublicProfileSummary } from '../landing.types';

const EMPTY_META: PublicProfileSearchMeta = {
  page: 1,
  pageSize: 8,
  totalItems: 0,
  totalPages: 0,
};

export function usePublicProfileSearch(filters: GuestSearchFilters, page: number) {
  const [profiles, setProfiles] = useState<PublicProfileSummary[]>([]);
  const [meta, setMeta] = useState(EMPTY_META);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setProfiles([]);
    setMeta({ ...EMPTY_META, page });

    searchPublicProfiles(filters, page, controller.signal)
      .then((result) => {
        setProfiles(result.data);
        setMeta(result.meta);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          requestError instanceof PublicProfilesApiError && requestError.status === 400
            ? 'Those search filters could not be applied. Please review them and try again.'
            : 'We could not load public profiles. Check that the API is running, then try again.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [filters, page, retryCount]);

  return {
    profiles,
    meta,
    isLoading,
    error,
    retry: () => setRetryCount((current) => current + 1),
  };
}
