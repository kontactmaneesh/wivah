import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { ActionButton } from '../../components/ui/ActionButton';
import { PublicHeader } from './components/PublicHeader';
import { getPublicProfileSummary, getPermittedPhotoUrl, PublicProfilesApiError } from './api/publicProfilesApi';
import type { PublicProfileSummary } from './landing.types';
import { profileInitials } from './profileInitials';

function genderLabel(gender: PublicProfileSummary['gender']) {
  const labels: Record<PublicProfileSummary['gender'], string> = {
    WOMAN: 'Woman',
    MAN: 'Man',
    NON_BINARY: 'Non-binary',
    SELF_DESCRIBED: 'Self-described',
    PREFER_NOT_TO_SAY: 'Prefer not to say',
  };
  return labels[gender];
}

function maritalStatusLabel(status: NonNullable<PublicProfileSummary['maritalStatus']>) {
  const labels: Record<NonNullable<PublicProfileSummary['maritalStatus']>, string> = {
    NEVER_MARRIED: 'Never married',
    DIVORCED: 'Divorced',
    WIDOWED: 'Widowed',
    SEPARATED: 'Separated',
    OTHER: 'Other',
  };
  return labels[status];
}

function PublicProfileMessage({ title, message, action, role }: { title: string; message: string; action: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <div className="public-site">
      <PublicHeader />
      <main className="public-message-page">
        <section className="public-message-card" aria-labelledby="profile-message-title" {...(role ? { role, 'aria-live': role === 'status' ? 'polite' : 'assertive' } : {})}>
          <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
          <h1 id="profile-message-title">{title}</h1>
          <p>{message}</p>
          {action}
        </section>
      </main>
    </div>
  );
}

export function PublicProfilePage() {
  const { profileId } = useParams();
  const [profile, setProfile] = useState<PublicProfileSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<'not-found' | 'unavailable' | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [photoUrl, setPhotoUrl] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setProfile(null);
    setError(null);

    if (!profileId) {
      setError('not-found');
      setIsLoading(false);
      return () => controller.abort();
    }

    getPublicProfileSummary(profileId, controller.signal)
      .then(setProfile)
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof PublicProfilesApiError && requestError.status === 404 ? 'not-found' : 'unavailable');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [profileId, retryCount]);

  useEffect(() => { const controller = new AbortController(); setPhotoUrl(''); const id = profile?.photoIds?.[0]; if (profileId && id) void getPermittedPhotoUrl(profileId,id,'guest',controller.signal).then(setPhotoUrl).catch(() => {}); return () => controller.abort(); }, [profileId,profile?.photoIds?.[0]]);

  if (isLoading) {
    return <PublicProfileMessage title="Loading profile summary" message="Fetching the public details for this profile." role="status" action={<span className="loading-indicator" aria-hidden="true" />} />;
  }

  if (error === 'not-found') {
    return <PublicProfileMessage title="Profile not found" message="This public profile is unavailable or may have been removed." role="status" action={<Link className="button button-primary" to="/#browse">Back to public profiles</Link>} />;
  }

  if (error || !profile) {
    return (
      <PublicProfileMessage
        title="Profile summary unavailable"
        message="We could not load this public profile. Check that the API is running, then try again."
        role="alert"
        action={<ActionButton variant="outline" type="button" busy={isLoading} onClick={() => setRetryCount((count) => count + 1)}>Try again</ActionButton>}
      />
    );
  }

  const location = [profile.city, profile.countryCode].filter(Boolean).join(', ');
  const facts = [
    { label: 'Gender', value: genderLabel(profile.gender) },
    ...(profile.maritalStatus ? [{ label: 'Marital status', value: maritalStatusLabel(profile.maritalStatus) }] : []),
    ...(profile.profession ? [{ label: 'Profession', value: profile.profession }] : []),
    ...(profile.highestQualification ? [{ label: 'Highest qualification', value: profile.highestQualification }] : []),
  ];

  return (
    <div className="public-site profile-detail-page">
      <PublicHeader />
      <main className="page-width public-profile-detail">
        <Link className="detail-back-link" to="/#browse"><span aria-hidden="true">←</span> Back to public profiles</Link>
        <article className="detail-card">
          <div className="detail-profile-placeholder">
            {photoUrl ? (
              <img className="detail-profile-image" src={photoUrl} alt={`Approved photo of ${profile.displayName}`} />
            ) : (
              <span aria-hidden="true">{profileInitials(profile.displayName)}</span>
            )}
            <small>Public profile summary</small>
          </div>
          <div className="detail-content">
            <span className="detail-kicker">Public profile summary</span>
            <h1>{profile.displayName}, {profile.age}</h1>
            {location && <p className="detail-location"><Icon name="pin" size={16} />{location}</p>}
            {profile.headline && <p className="detail-headline">{profile.headline}</p>}
            {profile.aboutMe && <p className="detail-about">{profile.aboutMe}</p>}
            <div className="detail-public-facts">
              {facts.map((fact) => <div key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong></div>)}
            </div>
            <aside className="detail-privacy-note"><Icon name="help" size={17} /><p>This guest view contains only the profile’s public summary. Contact details are not shown.</p></aside>
            <div className="detail-actions"><Link className="button button-primary" to="/register">Register to Express Interest <Icon name="arrow" size={15} /></Link><Link className="detail-login-link" to="/login">Already have an account? Login</Link></div>
          </div>
        </article>
      </main>
    </div>
  );
}
