import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { AuthApiError, checkMemberSession } from '../auth/auth.api';
import { Icon } from '../dashboard/components/Icon';
import { getMemberProfileSummary, getPermittedPhotoUrl, PublicProfilesApiError } from './api/publicProfilesApi';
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
        setError(requestError instanceof PublicProfilesApiError && requestError.status === 404 ? 'not-found' : 'unavailable');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [profileId, attempt, navigate, location.pathname, location.search]);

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
    <div className="detail-content"><span className="detail-kicker">Approved public profile summary</span><h1>{profile.displayName}, {profile.age}</h1>{locationText && <p className="detail-location"><Icon name="pin" size={16}/>{locationText}</p>}{profile.headline && <p className="detail-headline">{profile.headline}</p>}{profile.aboutMe && <p className="detail-about">{profile.aboutMe}</p>}
      <div className="detail-public-facts">{facts.map((fact) => <div key={fact.name}><span>{fact.name}</span><strong>{fact.value}</strong></div>)}</div><aside className="detail-privacy-note"><Icon name="help" size={17}/><p>This view contains only the profile’s public summary. Contact details are not shown.</p></aside>
      {shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={() => profileId && void shortlist.load([profileId])}>Try again</button></div>}
      <div className="member-summary-shortlist">{profile.visibility !== 'REGISTERED_USERS' && <button className="button button-outline" type="button" aria-pressed={shortlist.savedIds.has(profile.id)} disabled={!shortlist.loadedIds.has(profile.id) || shortlist.busyIds.has(profile.id)} onClick={() => void shortlist.toggle(profile.id)}>{shortlist.savedIds.has(profile.id) ? '♥ Saved · Remove' : '♡ Save to Shortlisted'}</button>}<Link className="member-summary-search-link" to={returnTo}>{returnTo.startsWith('/member/shortlisted') ? 'Back to Shortlisted' : 'Return to search'}</Link></div>
    </div></article></div>;
}
