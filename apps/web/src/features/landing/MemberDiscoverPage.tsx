import { useCallback, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthApiError, checkMemberSession } from '../auth/auth.api';
import { GuestSearchForm } from './components/GuestSearchForm';
import { PublicProfileGrid } from './components/PublicProfileGrid';
import { usePublicProfileSearch } from './hooks/usePublicProfileSearch';
import { INITIAL_GUEST_FILTERS } from './landing.constants';
import type { GuestSearchFilters } from './landing.types';
import { useShortlist } from '../shortlists/ShortlistContext';
import { searchMemberProfiles } from './api/publicProfilesApi';
import { useMemberContext } from '../dashboard/MemberLayout';
import { getPartnerPreferences } from '../profiles/partner-preferences.api';
import { useState } from 'react';

const allowedAgeRanges = new Set(['', '18-23', '24-32', '33-40', '41+']);

export function MemberDiscoverPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile } = useMemberContext();
  const [savedCategory, setSavedCategory] = useState<'BRIDE' | 'GROOM' | null>(null);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  useEffect(() => {
    if (!profile) { setPreferencesLoaded(true); setSavedCategory(null); return; }
    const controller = new AbortController(); setPreferencesLoaded(false);
    getPartnerPreferences(profile.id, controller.signal).then((settings) => { if (!controller.signal.aborted) { setSavedCategory(settings.lookingFor); setPreferencesLoaded(true); } }).catch(() => { if (!controller.signal.aborted) setPreferencesLoaded(true); });
    return () => controller.abort();
  }, [profile?.id]);
  const { filters: parsedFilters, page } = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const category = params.get('category');
    const ageRange = params.get('ageRange') ?? '';
    const parsedPage = Number(params.get('page') ?? '1');
    const nextFilters: GuestSearchFilters = {
      category: category === 'BRIDE' || category === 'GROOM' ? category : INITIAL_GUEST_FILTERS.category,
      ageRange: allowedAgeRanges.has(ageRange) ? ageRange : '',
      city: (params.get('city') ?? '').slice(0, 100),
      keyword: (params.get('keyword') ?? '').slice(0, 100),
    };
    return { filters: nextFilters, page: Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1 };
  }, [location.search]);

  const urlCategory = new URLSearchParams(location.search).get('category');
  const hasOverride = urlCategory === 'BRIDE' || urlCategory === 'GROOM';
  const effectiveCategory = hasOverride ? urlCategory : savedCategory;
  const filters = useMemo(() => ({ ...parsedFilters, category: effectiveCategory ?? parsedFilters.category }), [parsedFilters, effectiveCategory]);

  const checkSession = useCallback(async (signal: AbortSignal) => {
    try { await checkMemberSession(signal); }
    catch (error) {
      if (error instanceof AuthApiError && [401, 403].includes(error.status ?? -1)) navigate('/login', { replace: true });
      throw error;
    }
  }, [navigate]);
  const result = usePublicProfileSearch(filters, page, checkSession, searchMemberProfiles, hasOverride || (preferencesLoaded && Boolean(effectiveCategory)));
  const shortlist = useShortlist();
  const profileIds = useMemo(() => result.profiles.filter((profile) => profile.visibility !== 'REGISTERED_USERS').map((profile) => profile.id).join(','), [result.profiles]);
  useEffect(() => { const controller = new AbortController(); void shortlist.load(profileIds ? profileIds.split(',') : [], controller.signal); return () => controller.abort(); }, [profileIds, shortlist.load]);

  function buildSearch(nextFilters: GuestSearchFilters, nextPage = 1) {
    const params = new URLSearchParams({ category: nextFilters.category });
    if (nextFilters.ageRange) params.set('ageRange', nextFilters.ageRange);
    if (nextFilters.city.trim()) params.set('city', nextFilters.city.trim());
    if (nextFilters.keyword.trim()) params.set('keyword', nextFilters.keyword.trim());
    if (nextPage > 1) params.set('page', String(nextPage));
    navigate(`/member/discover?${params.toString()}`);
  }

  function summaryPath(profileId: string) {
    const returnTo = `${location.pathname}${location.search}`;
    return `/member/discover/${encodeURIComponent(profileId)}?returnTo=${encodeURIComponent(returnTo)}`;
  }

  return <div className="member-discover-content">
    <div className="member-page-heading"><span className="eyebrow">Public profile search</span><h1>Discover Matches</h1><p>Search approved public summaries. Private profile details and contact information stay private.</p></div>
    {hasOverride && savedCategory && urlCategory !== savedCategory && <div className="member-preferences-prompt" role="status"><p>Temporary search for {urlCategory === 'BRIDE' ? 'Bride' : 'Groom'}. Your saved choice remains {savedCategory === 'BRIDE' ? 'Bride' : 'Groom'}.</p><button type="button" className="button button-outline" onClick={() => buildSearch({ ...filters, category: savedCategory })}>Use saved choice</button></div>}
    {!effectiveCategory && preferencesLoaded && <div className="member-preferences-prompt" role="group" aria-label="Choose a discovery category"><p>Select Bride or Groom to begin a temporary search. This will not save your Looking For choice.</p><button className="button button-outline" type="button" onClick={() => buildSearch({ ...filters, category: 'BRIDE' })}>Bride</button> <button className="button button-outline" type="button" onClick={() => buildSearch({ ...filters, category: 'GROOM' })}>Groom</button></div>}
    {!preferencesLoaded && !hasOverride ? <div className="public-empty-state" role="status">Loading your saved Looking For choice…</div> : effectiveCategory && <GuestSearchForm key={location.search} initialFilters={filters} isSearching={result.isLoading} note="These results use public profile summaries. Saving is private; contact exchange is unavailable in this pilot." onSearch={(next) => buildSearch(next)} onReset={() => savedCategory ? buildSearch({ ...INITIAL_GUEST_FILTERS, category: savedCategory }) : navigate('/member/discover')} />}
    {shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={() => void shortlist.load(profileIds.split(','))}>Try again</button></div>}
    <PublicProfileGrid profiles={result.profiles} meta={result.meta} isLoading={(!hasOverride && !preferencesLoaded) || result.isLoading} error={result.error} onRetry={result.retry} onPageChange={(nextPage) => buildSearch(filters, nextPage)} summaryPath={summaryPath} memberMode shortlist={(profile) => ({ saved: shortlist.savedIds.has(profile.id), disabled: !shortlist.loadedIds.has(profile.id) || shortlist.busyIds.has(profile.id), onToggle: () => void shortlist.toggle(profile.id) })} />
    <Link className="member-back-dashboard" to="/dashboard">Back to dashboard</Link>
  </div>;
}
