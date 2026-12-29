import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PublicProfileCard } from '../landing/components/PublicProfileCard';
import { ActionButton } from '../../components/ui/ActionButton';
import { PaginationControls } from '../../components/ui/PaginationControls';
import { SearchField } from '../../components/ui/SearchField';
import { buildShortlistPath } from './shortlistRoutes';
import { useShortlist } from './ShortlistContext';
import { getShortlist, removeShortlist, ShortlistApiError } from './shortlists.api';
import type { ShortlistEntry } from './shortlists.api';

export function ShortlistedPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  const pageParam = Number(params.get('page') ?? '1');
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const [searchInput, setSearchInput] = useState(search);
  const [entries, setEntries] = useState<ShortlistEntry[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [writeError, setWriteError] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const shortlist = useShortlist();
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => setSearchInput(search), [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(false);
    getShortlist(page, search, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setEntries(result.data); setTotalPages(result.meta.totalPages); setTotalItems(result.meta.totalItems);
      if (page > result.meta.totalPages && result.meta.totalPages > 0) navigate(buildShortlistPath(search, result.meta.totalPages), { replace: true });
      else if (page > 1 && result.meta.totalPages === 0) navigate(buildShortlistPath(search), { replace: true });
    }).catch((requestError) => {
      if (controller.signal.aborted) return;
      if (requestError instanceof ShortlistApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError(true);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, search, attempt, navigate]);

  useEffect(() => { const controller = new AbortController(); const ids = entries.filter((item) => item.available).map((item) => item.profileId); void shortlist.load(ids, controller.signal); return () => controller.abort(); }, [entries, shortlist.load]);

  async function remove(profileId: string) {
    setWriteError(false);
    const success = await shortlist.toggle(profileId);
    if (success) refresh();
  }
  const returnTo = buildShortlistPath(search, page);

  return <div className="member-shortlisted-content">
    <div className="member-page-heading"><span className="eyebrow">Your saved profiles</span><h1>Shortlisted</h1><p>Profiles you saved privately to revisit. Saving does not notify the other member.</p></div>
    <form className="shortlist-search-form" role="search" onSubmit={(event) => { event.preventDefault(); navigate(buildShortlistPath(searchInput)); }}>
      <SearchField className="guest-field shortlist-search-field" label="Search saved profiles" value={searchInput} onChange={setSearchInput} placeholder="Name, city or profession" />
      <ActionButton type="submit">Search</ActionButton>
      {search && <ActionButton type="button" variant="outline" onClick={() => { setSearchInput(''); navigate(buildShortlistPath('')); }}>Clear search</ActionButton>}
    </form>
    {shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={refresh}>Try again</button></div>}
    {writeError && <div className="shortlist-feedback" role="alert">Could not remove that saved profile. Please try again.</div>}
    {loading ? <div className="public-empty-state" role="status">Loading your saved profiles…</div> : error ? <div className="public-empty-state" role="alert"><strong>Shortlisted profiles are unavailable</strong><button className="button button-outline" type="button" onClick={refresh}>Try again</button></div> : totalItems === 0 ? search ? <div className="public-empty-state" role="status"><strong>No saved profiles match “{search}”</strong><p>Try another name, city, or profession, or clear your search.</p><ActionButton variant="outline" type="button" onClick={() => { setSearchInput(''); navigate(buildShortlistPath('')); }}>Clear search</ActionButton></div> : <div className="public-empty-state" role="status"><strong>No saved profiles yet</strong><p>Explore approved public profiles and save someone you would like to revisit.</p><Link className="button button-primary" to="/member/discover">Discover Matches</Link></div> : <>
      <p className="member-result-count">{totalItems} saved {totalItems === 1 ? 'profile' : 'profiles'}</p>
      <div className="public-profile-grid">{entries.map((entry) => entry.available && entry.summary ? <PublicProfileCard key={entry.profileId} profile={entry.summary} viewer="member" to={`/member/discover/${entry.profileId}?returnTo=${encodeURIComponent(returnTo)}`} actionLabel="View summary" shortlist={{ saved: true, disabled: !shortlist.loadedIds.has(entry.profileId) || shortlist.busyIds.has(entry.profileId), onToggle: () => void remove(entry.profileId) }} /> : <article className="public-profile-card shortlist-unavailable" key={entry.profileId}><h2>Profile unavailable</h2><p>This saved profile is no longer available for public viewing.</p><button className="button button-outline" type="button" disabled={removingId === entry.profileId} onClick={() => void removeUnavailable(entry.profileId)}>Remove</button></article>)}</div>
      <PaginationControls page={page} totalPages={totalPages} label="Shortlisted profile pages" onPageChange={(nextPage) => navigate(buildShortlistPath(search, nextPage))} />
    </>}
  </div>;

  async function removeUnavailable(profileId: string) {
    // Unavailable entries have no public card state to load, but remain removable by their owner.
    setWriteError(false);
    setRemovingId(profileId);
    try { await removeShortlist(profileId); shortlist.clearError(); refresh(); }
    catch (requestError) {
      if (requestError instanceof ShortlistApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setWriteError(true);
    } finally { setRemovingId(null); }
  }
}
