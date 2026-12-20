import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PublicProfileCard } from '../landing/components/PublicProfileCard';
import { useShortlist } from './ShortlistContext';
import { getShortlist, removeShortlist, ShortlistApiError } from './shortlists.api';
import type { ShortlistEntry } from './shortlists.api';

export function ShortlistedPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const pageParam = Number(new URLSearchParams(location.search).get('page') ?? '1');
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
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

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(false);
    getShortlist(page, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setEntries(result.data); setTotalPages(result.meta.totalPages); setTotalItems(result.meta.totalItems);
      if (page > 1 && result.meta.totalPages > 0 && page > result.meta.totalPages) navigate(`/member/shortlisted?page=${result.meta.totalPages}`, { replace: true });
    }).catch((requestError) => {
      if (controller.signal.aborted) return;
      if (requestError instanceof ShortlistApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError(true);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, attempt, navigate]);

  useEffect(() => { const controller = new AbortController(); const ids = entries.filter((item) => item.available).map((item) => item.profileId); void shortlist.load(ids, controller.signal); return () => controller.abort(); }, [entries, shortlist.load]);

  async function remove(profileId: string) {
    setWriteError(false);
    const success = await shortlist.toggle(profileId);
    if (success) refresh();
  }
  const returnTo = `/member/shortlisted${page > 1 ? `?page=${page}` : ''}`;

  return <div className="member-shortlisted-content">
    <div className="member-page-heading"><span className="eyebrow">Your saved profiles</span><h1>Shortlisted</h1><p>Profiles you saved privately to revisit. Saving does not notify the other member.</p></div>
    {shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={refresh}>Try again</button></div>}
    {writeError && <div className="shortlist-feedback" role="alert">Could not remove that saved profile. Please try again.</div>}
    {loading ? <div className="public-empty-state" role="status">Loading your saved profiles…</div> : error ? <div className="public-empty-state" role="alert"><strong>Shortlisted profiles are unavailable</strong><button className="button button-outline" type="button" onClick={refresh}>Try again</button></div> : totalItems === 0 ? <div className="public-empty-state" role="status"><strong>No saved profiles yet</strong><p>Explore approved public profiles and save someone you would like to revisit.</p><Link className="button button-primary" to="/member/discover">Discover Matches</Link></div> : <>
      <p className="member-result-count">{totalItems} saved {totalItems === 1 ? 'profile' : 'profiles'}</p>
      <div className="public-profile-grid">{entries.map((entry) => entry.available && entry.summary ? <PublicProfileCard key={entry.profileId} profile={entry.summary} to={`/member/discover/${entry.profileId}?returnTo=${encodeURIComponent(returnTo)}`} actionLabel="View summary" shortlist={{ saved: true, disabled: !shortlist.loadedIds.has(entry.profileId) || shortlist.busyIds.has(entry.profileId), onToggle: () => void remove(entry.profileId) }} /> : <article className="public-profile-card shortlist-unavailable" key={entry.profileId}><h2>Profile unavailable</h2><p>This saved profile is no longer available for public viewing.</p><button className="button button-outline" type="button" disabled={removingId === entry.profileId} onClick={() => void removeUnavailable(entry.profileId)}>Remove</button></article>)}</div>
      {totalPages > 1 && <nav className="public-pagination" aria-label="Shortlisted pages"><button className="button button-outline" type="button" disabled={page <= 1} onClick={() => navigate(`/member/shortlisted?page=${page - 1}`)}>Previous</button><span>Page {page} of {totalPages}</span><button className="button button-outline" type="button" disabled={page >= totalPages} onClick={() => navigate(`/member/shortlisted?page=${page + 1}`)}>Next</button></nav>}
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
