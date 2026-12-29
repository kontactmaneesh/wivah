import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { InterestApiError, acceptInterest, formatInterestDeadline, getInterests, rejectInterest, withdrawInterest } from '../landing/api/interestsApi';
import type { InterestListEntry } from '../landing/api/interestsApi';

type Tab = 'received' | 'sent';

export function InterestsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab: Tab = params.get('tab') === 'sent' ? 'sent' : 'received';
  const [entries, setEntries] = useState<InterestListEntry[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const refresh = useCallback(() => setAttempt((current) => current + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(false);
    getInterests(tab, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setEntries(result.data); setPendingCount(result.meta.pendingReceivedCount);
    }).catch((requestError: unknown) => {
      if (controller.signal.aborted) return;
      if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) {
        navigate('/login', { replace: true, state: { from: '/member/interests' } });
      } else setError(true);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tab, attempt, navigate]);

  useEffect(() => {
    if (tab !== 'sent') return;
    const deadlines = entries.flatMap((entry) => {
      const deadline = entry.resendAvailableAt ? Date.parse(entry.resendAvailableAt) : Number.NaN;
      return Number.isFinite(deadline) && deadline > Date.now() ? [deadline] : [];
    });
    if (!deadlines.length) return;
    const deadline = Math.min(...deadlines);
    const refreshIfExpired = () => { if (Date.now() >= deadline) refresh(); };
    const timer = window.setTimeout(refreshIfExpired, Math.max(0, deadline - Date.now() + 25));
    window.addEventListener('focus', refreshIfExpired);
    document.addEventListener('visibilitychange', refreshIfExpired);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refreshIfExpired);
      document.removeEventListener('visibilitychange', refreshIfExpired);
    };
  }, [entries, refresh, tab]);

  async function act(id: string, action: 'accept' | 'reject' | 'withdraw') {
    setBusyId(id); setError(false);
    try {
      if (action === 'accept') await acceptInterest(id);
      else if (action === 'reject') await rejectInterest(id);
      else await withdrawInterest(id);
      refresh();
      window.dispatchEvent(new Event('wivah:interests-updated'));
    } catch (requestError) {
      if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError(true);
    } finally { setBusyId(null); }
  }

  return <section className="interests-page">
    <header className="member-page-heading"><span className="eyebrow">Your connections</span><h1>Interests</h1><p>Review interest privately. Accepting does not share phone numbers or email addresses.</p></header>
    <nav className="interest-tabs" aria-label="Interest lists">
      <Link to="?tab=received" aria-current={tab === 'received' ? 'page' : undefined} onClick={() => setParams({ tab: 'received' })}>Received{pendingCount > 0 && <span className="interest-count">{pendingCount}</span>}</Link>
      <Link to="?tab=sent" aria-current={tab === 'sent' ? 'page' : undefined} onClick={() => setParams({ tab: 'sent' })}>Sent</Link>
    </nav>
    {error && <div className="shortlist-feedback" role="alert">Interests could not be loaded or updated. Try again.<button type="button" onClick={refresh}>Try again</button></div>}
    {loading ? <div className="public-empty-state" role="status">Loading {tab} interests…</div> : error ? null : entries.length === 0
      ? <div className="public-empty-state" role="status"><strong>{tab === 'received' ? 'No interests received yet' : 'No interests sent yet'}</strong><p>Discover approved profiles to express or respond to interest.</p><Link className="button button-primary" to="/member/discover">Discover Matches</Link></div>
      : <div className="interest-list">{entries.map((entry) => <article className="interest-card" key={entry.id}>
        {entry.unavailable || !entry.summary ? <><h2>Profile unavailable</h2><p>This profile is no longer available. Its details are hidden.</p></> : <>
          <div><h2>{entry.summary.displayName}, {entry.summary.age}</h2><p>{[entry.summary.city, entry.summary.profession].filter(Boolean).join(' · ')}</p><p className="profile-code">Wivah ID · {entry.summary.profileCode}</p></div>
          <Link className="button button-outline" to={`/member/discover/${encodeURIComponent(entry.summary.id)}?returnTo=/member/interests?tab=${tab}`}>View profile</Link>
        </>}
        <p className="interest-date">{tab === 'received' ? 'Received' : 'Sent'} {new Date(entry.createdAt).toLocaleString()}</p>
        <p className="interest-status" role="status">Status · {entry.status === 'ACCEPTED' ? 'Interest accepted' : entry.status.toLowerCase()}</p>
        {entry.resendAvailableAt && Date.parse(entry.resendAvailableAt) > Date.now() && <p className="interest-cooldown">You can send interest again on {formatInterestDeadline(entry.resendAvailableAt)}.</p>}
        {!entry.unavailable && entry.status === 'PENDING' && tab === 'received' && <div className="interest-actions"><ActionButton type="button" disabled={busyId === entry.id} onClick={() => void act(entry.id, 'accept')}>Accept</ActionButton><ActionButton type="button" variant="outline" disabled={busyId === entry.id} onClick={() => void act(entry.id, 'reject')}>Decline</ActionButton></div>}
        {entry.status === 'PENDING' && tab === 'sent' && <ActionButton type="button" variant="outline" disabled={busyId === entry.id} onClick={() => void act(entry.id, 'withdraw')}>Withdraw</ActionButton>}
      </article>)}</div>}
  </section>;
}
