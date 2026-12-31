import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { AuthApiError, checkMemberSession } from '../auth/auth.api';
import { Icon } from '../dashboard/components/Icon';
import { getMemberProfileSummary, getPermittedPhotoUrl, PublicProfilesApiError } from './api/publicProfilesApi';
import { formatInterestDeadline, getInterestPreview, InterestApiError, sendInterest } from './api/interestsApi';
import type { InterestPreview } from './api/interestsApi';
import type { PublicProfileSummary } from './landing.types';
import { useShortlist } from '../shortlists/ShortlistContext';
import { resolveMemberSummaryReturnPath } from '../shortlists/shortlistRoutes';
import { profileInitials } from './profileInitials';

function label(value: string) { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }

export function MemberPublicProfilePage() {
  const { profileId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PublicProfileSummary | null>(null);
  const [error, setError] = useState<'not-found' | 'unavailable' | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [photoUrls, setPhotoUrls] = useState<Array<{ id: string; url: string }>>([]);
  const [interestPreview, setInterestPreview] = useState<InterestPreview | null>(null);
  const [interestAttempt, setInterestAttempt] = useState(0);
  const [confirmInterest, setConfirmInterest] = useState(false);
  const [sendingInterest, setSendingInterest] = useState(false);
  const [interestError, setInterestError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const interestTriggerRef = useRef<HTMLButtonElement>(null);
  const shortlist = useShortlist();
  const returnTo = useMemo(() => {
    const candidate = new URLSearchParams(location.search).get('returnTo') ?? '';
    return resolveMemberSummaryReturnPath(candidate, window.location.origin);
  }, [location.search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setProfile(null); setError(null);
    if (!profileId) { setError('not-found'); setLoading(false); return () => controller.abort(); }
    checkMemberSession(controller.signal)
      .then(() => getMemberProfileSummary(profileId, controller.signal))
      .then((result) => { if (!controller.signal.aborted) setProfile(result); })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        if (requestError instanceof AuthApiError && [401, 403].includes(requestError.status ?? -1)) {
          navigate('/login', { replace: true, state: { from: `${location.pathname}${location.search}` } });
          return;
        }
        setError((requestError instanceof PublicProfilesApiError || requestError instanceof InterestApiError) && requestError.status === 404 ? 'not-found' : 'unavailable');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [profileId, attempt, navigate, location.pathname, location.search]);

  useEffect(() => {
    const controller = new AbortController();
    setInterestPreview(null);
    if (!profileId) return () => controller.abort();
    void checkMemberSession(controller.signal)
      .then(() => getInterestPreview(profileId, controller.signal))
      .then((result) => { if (!controller.signal.aborted) setInterestPreview(result); })
      .catch(() => {});
    return () => controller.abort();
  }, [profileId, interestAttempt]);

  useEffect(() => {
    const deadline = interestPreview?.action === 'COOLDOWN' && interestPreview.resendAvailableAt
      ? Date.parse(interestPreview.resendAvailableAt)
      : Number.NaN;
    const refreshPreview = () => {
      if (document.visibilityState === 'visible') setInterestAttempt((current) => current + 1);
    };
    const refreshIfExpired = () => {
      if (Number.isFinite(deadline) && Date.now() >= deadline) refreshPreview();
    };
    const timer = Number.isFinite(deadline)
      ? window.setTimeout(refreshIfExpired, Math.max(0, deadline - Date.now() + 25))
      : undefined;
    window.addEventListener('focus', refreshPreview);
    document.addEventListener('visibilitychange', refreshPreview);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('focus', refreshPreview);
      document.removeEventListener('visibilitychange', refreshPreview);
    };
  }, [interestPreview]);

  const photoIdKey = profile?.photoIds?.join(',') ?? '';
  useEffect(() => {
    const controller = new AbortController();
    setPhotoUrls([]);
    const photoIds = photoIdKey ? photoIdKey.split(',') : [];
    if (profileId && photoIds.length) {
      void Promise.all(photoIds.map(async (id) => {
        try { return { id, url: await getPermittedPhotoUrl(profileId, id, 'member', controller.signal) }; }
        catch { return null; }
      })).then((results) => {
        if (!controller.signal.aborted) setPhotoUrls(results.filter((photo): photo is { id: string; url: string } => photo !== null));
      });
    }
    return () => controller.abort();
  }, [profileId, photoIdKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmInterest && !dialog.open) dialog.showModal();
    if (!confirmInterest && dialog.open) dialog.close();
  }, [confirmInterest]);

  function closeInterestConfirmation() {
    setConfirmInterest(false);
    setInterestError('');
    requestAnimationFrame(() => interestTriggerRef.current?.focus());
  }

  async function confirmAndSendInterest() {
    if (!profileId) return;
    setSendingInterest(true); setInterestError('');
    try {
      if (!interestPreview?.consentProof) throw new InterestApiError(409);
      await sendInterest(profileId, interestPreview.consentProof);
      setInterestPreview((current) => current ? { ...current, action: 'SENT' } : current);
      closeInterestConfirmation();
    } catch (requestError) {
      setInterestError(requestError instanceof InterestApiError && requestError.status === 409
        ? 'This interest cannot be sent right now. Refresh the profile to see its current status.'
        : 'Could not send interest. Please try again.');
    } finally { setSendingInterest(false); }
  }

  useEffect(() => { const controller = new AbortController(); if (profileId && profile) void shortlist.load([profileId], controller.signal); return () => controller.abort(); }, [profileId, profile, shortlist.load]);

  if (loading) return <section className="member-summary-state" role="status"><span className="loading-indicator" aria-hidden="true"/><h1>Loading public profile</h1><p>Loading the approved public summary.</p></section>;
  if (error || !profile) return <section className="member-summary-state" role={error === 'unavailable' ? 'alert' : 'status'}><h1>{error === 'not-found' ? 'Profile not found' : 'Profile summary unavailable'}</h1><p>{error === 'not-found' ? 'This profile is not available for public viewing.' : 'We could not load this profile. Check the API connection and try again.'}</p>{error === 'unavailable' && <ActionButton variant="outline" type="button" onClick={() => setAttempt((current) => current + 1)}>Try again</ActionButton>}<Link className="button button-outline" to={returnTo}>Back to profiles</Link></section>;

  const facts = [
    { name: 'Gender', value: label(profile.gender) },
    ...(profile.maritalStatus ? [{ name: 'Marital status', value: label(profile.maritalStatus) }] : []),
    ...(profile.profession ? [{ name: 'Profession', value: profile.profession }] : []),
    ...(profile.highestQualification ? [{ name: 'Highest qualification', value: profile.highestQualification }] : []),
  ];
  const locationText = [profile.city, profile.countryCode].filter(Boolean).join(', ');

  return <div className="member-summary-content"><Link className="detail-back-link" to={returnTo}><span aria-hidden="true">←</span> Back to profiles</Link><article className="detail-card">
    <div className="detail-profile-placeholder">{photoUrls.length ? <div className="detail-profile-gallery" role="group" aria-label={`${photoUrls.length} approved profile photos`}>{photoUrls.map((photo, index) => <img key={photo.id} className={index === 0 ? 'detail-profile-image' : 'detail-profile-gallery-photo'} src={photo.url} alt={`Approved profile photo ${index + 1} of ${photoUrls.length} for ${profile.displayName}`}/>)}</div> : <span aria-hidden="true">{profileInitials(profile.displayName)}</span>}<small>Approved profile summary</small></div>
    <div className="detail-content"><span className="detail-kicker">Approved public profile summary</span><h1>{profile.displayName}, {profile.age}</h1><p className="profile-code">Wivaah ID · {profile.profileCode}</p>{locationText && <p className="detail-location"><Icon name="pin" size={16}/>{locationText}</p>}{profile.headline && <p className="detail-headline">{profile.headline}</p>}{profile.aboutMe && <p className="detail-about">{profile.aboutMe}</p>}
      <div className="detail-public-facts">{facts.map((fact) => <div key={fact.name}><span>{fact.name}</span><strong>{fact.value}</strong></div>)}</div><aside className="detail-privacy-note"><Icon name="help" size={17}/><p>This view contains only the profile’s public summary. Contact details are not shown.</p></aside>
      {shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={() => profileId && void shortlist.load([profileId])}>Try again</button></div>}
      {interestError && <div className="shortlist-feedback" role="alert">{interestError}</div>}
      <div className="detail-actions">
        {interestPreview?.action === 'SEND' && <ActionButton ref={interestTriggerRef} type="button" onClick={() => setConfirmInterest(true)}>Express interest</ActionButton>}
        {interestPreview?.action === 'SENT' && <p className="interest-current-status" role="status">Interest sent · Awaiting response</p>}
        {interestPreview?.action === 'RESPOND' && <Link className="button button-primary" to="/member/interests?tab=received">Respond to interest</Link>}
        {interestPreview?.action === 'COOLDOWN' && <p className="interest-current-status" role="status">You can send interest again on {formatInterestDeadline(interestPreview.resendAvailableAt ?? '')}</p>}
      </div>
      <div className="member-summary-shortlist">{profile.visibility !== 'REGISTERED_USERS' && <button className="button button-outline" type="button" aria-pressed={shortlist.savedIds.has(profile.id)} disabled={!shortlist.loadedIds.has(profile.id) || shortlist.busyIds.has(profile.id)} onClick={() => void shortlist.toggle(profile.id)}>{shortlist.savedIds.has(profile.id) ? '♥ Saved · Remove' : '♡ Save to Shortlisted'}</button>}<Link className="member-summary-search-link" to={returnTo}>{returnTo.startsWith('/member/shortlisted') ? 'Back to Shortlisted' : 'Return to search'}</Link></div>
    </div></article>
    <dialog className="interest-confirm-dialog" ref={dialogRef} onCancel={(event) => { event.preventDefault(); closeInterestConfirmation(); }} aria-labelledby="interest-confirm-title">
      <h2 id="interest-confirm-title">Send interest to {profile.displayName}?</h2>
      <p>{profile.displayName}, {profile.age} · Wivaah ID {profile.profileCode}</p>
      <h3>How they will see you</h3>
      <p>{interestPreview?.senderPreview.displayName}, {interestPreview?.senderPreview.age} · Wivaah ID {interestPreview?.senderPreview.profileCode}</p>
      {!interestPreview?.senderPreview.photoIds?.length && <p>Your photo is private to this member. They will see your initials and permitted profile details.</p>}
      <p>If {profile.displayName} accepts, you both can see each other's current contact details. They will see:</p>
      <ul>{interestPreview?.ownContacts?.email && <li>Email · {interestPreview.ownContacts.email}</li>}{interestPreview?.ownContacts?.mobileNumber && <li>Mobile · {interestPreview.ownContacts.mobileNumber}</li>}{!interestPreview?.ownContacts?.email && !interestPreview?.ownContacts?.mobileNumber && <li>No email or mobile is currently saved.</li>}</ul>
      <div className="detail-actions"><ActionButton type="button" disabled={sendingInterest || (!interestPreview?.ownContacts?.email && !interestPreview?.ownContacts?.mobileNumber)} onClick={() => void confirmAndSendInterest()}>{sendingInterest ? 'Sending…' : 'Send interest & share contact details'}</ActionButton><ActionButton type="button" variant="outline" disabled={sendingInterest} onClick={closeInterestConfirmation}>Cancel</ActionButton></div>
    </dialog>
    </div>;
}
