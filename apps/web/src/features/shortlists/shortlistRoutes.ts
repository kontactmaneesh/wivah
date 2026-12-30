/** Build the canonical Shortlisted URL so refreshes and summary returns keep the current view. */
export function buildShortlistPath(search: string, page = 1): string {
  const params = new URLSearchParams();
  const normalizedSearch = search.trim().slice(0, 100);
  if (normalizedSearch) params.set('search', normalizedSearch);
  if (Number.isInteger(page) && page > 1) params.set('page', String(page));
  const query = params.toString();
  return `/member/shortlisted${query ? `?${query}` : ''}`;
}

/** Accept only same-origin member destinations and normalize shortlist search/page state. */
export function resolveMemberSummaryReturnPath(candidate: string, origin: string): string {
  if (candidate === '/dashboard') return candidate;
  if (candidate.startsWith('/member/recommendations') && !candidate.startsWith('//')) {
    try {
      const destination = new URL(candidate, origin);
      const params = new URLSearchParams(destination.search);
      const keys = [...params.keys()];
      const pageValue = params.get('page');
      const validPage = pageValue === null || (/^[1-9]\d*$/.test(pageValue) && Number(pageValue) <= 1_000_000);
      if (destination.origin === origin && destination.pathname === '/member/recommendations' && !destination.hash &&
        keys.every((key) => key === 'page') && new Set(keys).size === keys.length && validPage) {
        return pageValue && Number(pageValue) > 1 ? `/member/recommendations?page=${pageValue}` : '/member/recommendations';
      }
    } catch {
      return '/member/discover?category=BRIDE';
    }
  }
  if (candidate.startsWith('/member/shortlisted') && !candidate.startsWith('//')) {
    try {
      const destination = new URL(candidate, origin);
      const params = new URLSearchParams(destination.search);
      const keys = [...params.keys()];
      const pageValue = params.get('page');
      const validPage = pageValue === null || (/^[1-9]\d*$/.test(pageValue) && Number(pageValue) <= 1_000_000);
      if (destination.origin === origin && destination.pathname === '/member/shortlisted' && !destination.hash &&
        keys.every((key) => key === 'search' || key === 'page') && new Set(keys).size === keys.length &&
        validPage && (params.get('search')?.length ?? 0) <= 100) {
        return buildShortlistPath(params.get('search') ?? '', pageValue ? Number(pageValue) : 1);
      }
    } catch {
      return '/member/discover?category=BRIDE';
    }
  }
  if (candidate.startsWith('/') && !candidate.startsWith('//')) {
    try {
      const destination = new URL(candidate, origin);
      if (destination.origin === origin && destination.pathname === '/member/discover' && !destination.hash) {
        return `${destination.pathname}${destination.search}`;
      }
    } catch {
      return '/member/discover?category=BRIDE';
    }
  }
  return '/member/discover?category=BRIDE';
}
