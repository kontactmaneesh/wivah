import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { PaginationControls } from '../../components/ui/PaginationControls';
import { PublicProfileCard } from '../landing/components/PublicProfileCard';
import { useShortlist } from '../shortlists/ShortlistContext';
import { getRecommendations, RecommendationsApiError, type RecommendationEntry } from './recommendations.api';

export function RecommendationsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const pageParam = Number(new URLSearchParams(location.search).get('page') ?? '1');
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const [entries, setEntries] = useState<RecommendationEntry[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const shortlist = useShortlist();
  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setFailed(false);
    getRecommendations(page, 12, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setEntries(result.data); setTotalPages(result.meta.totalPages); setTotalItems(result.meta.totalItems);
      if (page > result.meta.totalPages && result.meta.totalPages > 0) navigate(`/member/recommendations?page=${result.meta.totalPages}`, { replace: true });
      else if (page > 1 && result.meta.totalPages === 0) navigate('/member/recommendations', { replace: true });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof RecommendationsApiError && [401, 403].includes(error.status)) navigate('/login', { replace: true });
      else setFailed(true);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, attempt, navigate]);

  useEffect(() => { const controller = new AbortController(); void shortlist.load(entries.map(({ profile }) => profile.id), controller.signal); return () => controller.abort(); }, [entries, shortlist.load]);

  return <section className="member-recommendations-page" aria-labelledby="all-recommendations-title">
    <div className="member-page-heading"><span className="eyebrow">Your private discovery list</span><h1 id="all-recommendations-title">Recommended matches</h1><p>Preference alignment describes available profile information. It does not predict relationship success.</p><Link className="text-link" to="/member/partner-preferences">Edit partner preferences</Link></div>
    {loading ? <div className="public-empty-state" role="status">Loading your recommendations…</div> : failed ? <div className="public-empty-state public-error-state" role="alert"><strong>Recommendations are temporarily unavailable</strong><p>Try again, or continue browsing approved profiles.</p><ActionButton variant="outline" type="button" onClick={retry}>Try again</ActionButton><Link className="button button-outline" to="/member/discover">Discover Matches</Link></div> : entries.length === 0 ? <div className="public-empty-state" role="status"><strong>No fresh recommendations right now</strong><p>Profiles you have viewed recently, shortlisted, or exchanged an interest with are kept out of this list. Your preferences are never relaxed automatically.</p><div className="empty-state-actions"><Link className="button button-outline" to="/member/partner-preferences">Edit preferences</Link><Link className="button button-outline" to="/member/discover">Discover Matches</Link><Link className="button button-outline" to="/member/shortlisted">Shortlisted</Link></div></div> : <>
      <p className="member-result-count">{totalItems} {totalItems === 1 ? 'recommendation' : 'recommendations'}</p>
      <div className="public-profile-grid">{entries.map(({ profile, preferenceAlignment }) => <article className="recommendation-card" key={profile.id}><PublicProfileCard profile={profile} viewer="member" to={`/member/discover/${profile.id}?returnTo=${encodeURIComponent(`/member/recommendations?page=${page}`)}`} actionLabel="View summary" shortlist={{ saved: shortlist.savedIds.has(profile.id), disabled: !shortlist.loadedIds.has(profile.id) || shortlist.busyIds.has(profile.id), onToggle: () => void shortlist.toggle(profile.id) }} /><div className="recommendation-explanation"><strong>{preferenceAlignment.limitedInformation ? 'Limited information' : preferenceAlignment.score === null ? 'More information needed' : `${preferenceAlignment.score}% preference alignment`}</strong><span>{preferenceAlignment.compared} of {preferenceAlignment.configured} criteria compared{preferenceAlignment.coveragePercent === null ? '' : ` · ${preferenceAlignment.coveragePercent}% coverage`}</span>{preferenceAlignment.reasons.map((reason) => <span key={reason}>{reason}</span>)}</div></article>)}</div>
      <PaginationControls page={page} totalPages={totalPages} label="Recommendation pages" onPageChange={(nextPage) => navigate(nextPage === 1 ? '/member/recommendations' : `/member/recommendations?page=${nextPage}`)} />
    </>}
  </section>;
}
