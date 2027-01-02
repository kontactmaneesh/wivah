import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { InterestApiError, acceptInterest, formatInterestDeadline, getContactDetails, getContactPreview, getInterestNotificationEntry, getInterests, grantContactConsent, rejectInterest, withdrawInterest } from '../landing/api/interestsApi';
import { markNotificationRead, resolveNotificationTarget } from '../notifications/notifications.api';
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
  const [noticeReadFailed, setNoticeReadFailed] = useState(false);
  const noticeId = params.get('notice');
  const noticeTarget = useRef<HTMLElement>(null);
  const [contactDialog, setContactDialog] = useState<{ id: string; proof: string; contacts: { email: string | null; mobileNumber: string | null } | null; action: 'accept' | 'consent' } | null>(null);
  const [contactValues, setContactValues] = useState<{ id: string; email: string | null; mobileNumber: string | null } | null>(null);
  const [contactBusy, setContactBusy] = useState(false);
  const [stalePreview, setStalePreview] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const refresh = useCallback(() => setAttempt((current) => current + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(false);
    if (noticeId) {
      (async () => {
        try {
          const target = (await resolveNotificationTarget(noticeId)).data;
          if (target.kind !== 'interest') throw new InterestApiError(404);
          const entry = await getInterestNotificationEntry(target.interestId, controller.signal);
          if (controller.signal.aborted) return;
          setEntries([entry.data]); setPendingCount(0);
          if (target.tab !== tab) setParams({ tab: target.tab, notice: noticeId }, { replace: true });
          try {
            await markNotificationRead(noticeId);
            window.dispatchEvent(new Event('wivah:notifications-updated'));
          } catch { setNoticeReadFailed(true); }
        } catch (requestError) {
          if (controller.signal.aborted) return;
          if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true, state: { from: `/member/interests?notice=${noticeId}` } });
          else { setError(true); setEntries([]); }
        } finally { if (!controller.signal.aborted) setLoading(false); }
      })();
      return () => controller.abort();
    }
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
  }, [tab, attempt, navigate, noticeId, setParams]);

  useEffect(() => {
    if (!loading && noticeId && entries.length) noticeTarget.current?.focus();
  }, [entries, loading, noticeId]);

  useEffect(() => {
    if (contactDialog && !dialogRef.current?.open) dialogRef.current?.showModal();
    if (!contactDialog && dialogRef.current?.open) dialogRef.current.close();
  }, [contactDialog]);

  useEffect(() => {
    setContactValues(null);
    setContactDialog(null);
  }, [tab]);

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

  async function act(id: string, action: 'reject' | 'withdraw') {
    setBusyId(id); setError(false);
    try {
      if (action === 'reject') await rejectInterest(id);
      else await withdrawInterest(id);
      refresh();
      window.dispatchEvent(new Event('wivah:interests-updated'));
    } catch (requestError) {
      if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError(true);
    } finally { setBusyId(null); }
  }

  async function prepareConsent(id: string, action: 'accept' | 'consent') {
    setError(false); setContactBusy(true);
    try {
      const preview = await getContactPreview(id);
      setContactDialog({ id, proof: preview.consentProof, contacts: preview.ownContacts, action });
    } catch (requestError) {
      if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError(true);
    } finally { setContactBusy(false); }
  }

  async function confirmConsent() {
    if (!contactDialog) return;
    setContactBusy(true); setError(false);
    try {
      if (contactDialog.action === 'accept') await acceptInterest(contactDialog.id, contactDialog.proof);
      else await grantContactConsent(contactDialog.id, contactDialog.proof);
      setContactDialog(null); refresh();
      window.dispatchEvent(new Event('wivah:interests-updated'));
    } catch (requestError) {
      if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else { setStalePreview(requestError instanceof InterestApiError && requestError.status === 409); setError(true); }
    } finally { setContactBusy(false); }
  }

  async function revealContacts(id: string) {
    setContactBusy(true); setError(false);
    try {
      const details = await getContactDetails(id);
      setContactValues({ id, ...details });
    } catch (requestError) {
      if (requestError instanceof InterestApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError(true);
    } finally { setContactBusy(false); }
  }

  return <section className="interests-page">
    {noticeId && <Link className="text-link" to="/member/notifications">← Back to notifications</Link>}
    <header className="member-page-heading"><span className="eyebrow">Your connections</span><h1>Interests</h1><p>Accepting an interest shares the contact details both members have agreed to share.</p></header>
    <nav className="interest-tabs" aria-label="Interest lists">
      <Link to="?tab=received" aria-current={tab === 'received' ? 'page' : undefined} onClick={() => setParams({ tab: 'received' })}>Received{pendingCount > 0 && <span className="interest-count">{pendingCount}</span>}</Link>
      <Link to="?tab=sent" aria-current={tab === 'sent' ? 'page' : undefined} onClick={() => setParams({ tab: 'sent' })}>Sent</Link>
    </nav>
    {error && <div className="shortlist-feedback" role="alert">{noticeId ? 'This interest is no longer available or cannot be opened. It may have been withdrawn or its profile access changed.' : stalePreview ? 'Your contact preview expired or changed. Review the current details and try again.' : 'Interests could not be loaded or updated. Try again.'}<button type="button" onClick={refresh}>Try again</button></div>}
    {noticeReadFailed && noticeId && <p role="alert">Interest opened, but the notice could not be marked as read. <button type="button" onClick={() => { setNoticeReadFailed(false); void markNotificationRead(noticeId).then(() => window.dispatchEvent(new Event('wivah:notifications-updated'))).catch(() => setNoticeReadFailed(true)); }}>Retry</button></p>}
    {loading ? <div className="public-empty-state" role="status">Loading {tab} interests…</div> : error ? null : entries.length === 0
      ? <div className="public-empty-state" role="status"><strong>{tab === 'received' ? 'No interests received yet' : 'No interests sent yet'}</strong><p>Discover approved profiles to express or respond to interest.</p><Link className="button button-primary" to="/member/discover">Discover Matches</Link></div>
      : <div className="interest-list">{entries.map((entry) => <article ref={noticeId ? noticeTarget : undefined} tabIndex={noticeId ? -1 : undefined} aria-label={noticeId ? 'Opened interest notification' : undefined} className="interest-card" key={entry.id}>
        {entry.unavailable || !entry.summary ? <><h2>Profile unavailable</h2><p>This profile is no longer available. Its details are hidden.</p></> : <>
          <div><h2>{entry.summary.displayName}, {entry.summary.age}</h2><p>{[entry.summary.city, entry.summary.profession].filter(Boolean).join(' · ')}</p><p className="profile-code">Wivaah ID · {entry.summary.profileCode}</p></div>
          <Link className="button button-outline" to={`/member/discover/${encodeURIComponent(entry.summary.id)}?returnTo=/member/interests?tab=${tab}`}>View profile</Link>
        </>}
        <p className="interest-date">{tab === 'received' ? 'Received' : 'Sent'} {new Date(entry.createdAt).toLocaleString()}</p>
        <p className="interest-status" role="status">Status · {entry.status === 'ACCEPTED' ? 'Interest accepted' : entry.status.toLowerCase()}</p>
        {entry.resendAvailableAt && Date.parse(entry.resendAvailableAt) > Date.now() && <p className="interest-cooldown">You can send interest again on {formatInterestDeadline(entry.resendAvailableAt)}.</p>}
        {!entry.unavailable && entry.status === 'PENDING' && tab === 'received' && <div className="interest-actions"><ActionButton type="button" disabled={contactBusy || busyId === entry.id} onClick={() => void prepareConsent(entry.id, 'accept')}>Accept & share contact details</ActionButton><ActionButton type="button" variant="outline" disabled={busyId === entry.id} onClick={() => void act(entry.id, 'reject')}>Decline</ActionButton></div>}
        {entry.status === 'PENDING' && tab === 'sent' && <ActionButton type="button" variant="outline" disabled={busyId === entry.id} onClick={() => void act(entry.id, 'withdraw')}>Withdraw</ActionButton>}
        {!entry.unavailable && entry.status === 'ACCEPTED' && entry.ownConsent && entry.counterpartConsent && <ActionButton type="button" variant="outline" disabled={contactBusy} onClick={() => contactValues?.id === entry.id ? setContactValues(null) : void revealContacts(entry.id)}>{contactValues?.id === entry.id ? 'Hide contact details' : 'View contact details'}</ActionButton>}
        {!entry.unavailable && entry.status === 'ACCEPTED' && entry.ownConsent && !entry.counterpartConsent && <p className="interest-status">Waiting for the other member to agree to contact sharing.</p>}
        {!entry.unavailable && entry.status === 'ACCEPTED' && !entry.ownConsent && <ActionButton type="button" variant="outline" disabled={contactBusy} onClick={() => void prepareConsent(entry.id, 'consent')}>Agree to share contact details</ActionButton>}
        {!entry.unavailable && entry.status === 'PENDING' && tab === 'sent' && !entry.ownConsent && <ActionButton type="button" variant="outline" disabled={contactBusy} onClick={() => void prepareConsent(entry.id, 'consent')}>Agree to share contact details</ActionButton>}
        {contactValues?.id === entry.id && <div className="interest-contact-details" role="status"><strong>Contact details</strong>{contactValues.email && <p>Email · <a href={`mailto:${contactValues.email}`}>{contactValues.email}</a></p>}{contactValues.mobileNumber && <p>Mobile · <a href={`tel:${contactValues.mobileNumber}`}>{contactValues.mobileNumber}</a></p>}</div>}
      </article>)}</div>}
    <dialog className="interest-confirm-dialog" ref={dialogRef} onCancel={(event) => { event.preventDefault(); setContactDialog(null); }}>
      <h2>{contactDialog?.action === 'accept' ? 'Accept and share contact details?' : 'Agree to share contact details?'}</h2>
      <p>If the interest is accepted and both members agree, the other member can see your current contact details.</p>
      <ul>{contactDialog?.contacts?.email && <li>Email · {contactDialog.contacts.email}</li>}{contactDialog?.contacts?.mobileNumber && <li>Mobile · {contactDialog.contacts.mobileNumber}</li>}{!contactDialog?.contacts?.email && !contactDialog?.contacts?.mobileNumber && <li>No email or mobile is currently saved.</li>}</ul>
      <div className="detail-actions"><ActionButton type="button" disabled={contactBusy || (!contactDialog?.contacts?.email && !contactDialog?.contacts?.mobileNumber)} onClick={() => void confirmConsent()}>{contactBusy ? 'Saving…' : 'Confirm and share'}</ActionButton><ActionButton type="button" variant="outline" disabled={contactBusy} onClick={() => setContactDialog(null)}>Cancel</ActionButton></div>
    </dialog>
  </section>;
}
