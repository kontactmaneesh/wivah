import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicProfileSummary } from '../landing.types';
import { profileInitials } from '../profileInitials';

export function PublicProfileCard({ profile, to, actionLabel = 'View Summary', shortlist, viewer = 'guest' }: { profile: PublicProfileSummary; to?: string; actionLabel?: string; viewer?: 'guest'|'member'; shortlist?: { saved: boolean; disabled: boolean; onToggle: () => void } }) {
  const facts = [profile.profession, profile.highestQualification].filter((value): value is string => Boolean(value));
  const [photoUrl, setPhotoUrl] = useState('');
  useEffect(() => {
    let active = true; setPhotoUrl('');
    const id = profile.photoIds?.[0];
    if (id) {
      const base = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/+$/, '');
      const path = viewer === 'member' ? `/photos/member/${profile.id}/${id}/thumb` : `/public/photos/${profile.id}/${id}/thumb`;
      void fetch(`${base}${path}`, {credentials: viewer === 'member' ? 'include' : 'omit', headers:{Accept:'application/json'}}).then((r) => r.ok ? r.json() : null).then((result: {url?:string}|null) => { if (active && result?.url) setPhotoUrl(result.url); }).catch(() => {});
    }
    return () => { active = false; };
  }, [profile.id, profile.photoIds?.[0], viewer]);

  return (
    <article className="public-profile-card">
      <div className="public-profile-photo-wrap">
        {photoUrl ? <img className="public-profile-photo" src={photoUrl} alt={`Approved photo of ${profile.displayName}`} loading="lazy" /> : (
          <span className="public-profile-initials" aria-hidden="true">{profileInitials(profile.displayName)}</span>
        )}
        <span className="approved-label"><span aria-hidden="true">✓</span> Approved public summary</span>
        {shortlist && profile.visibility !== 'REGISTERED_USERS' && <button className="shortlist-card-control" type="button" disabled={shortlist.disabled} aria-pressed={shortlist.saved} aria-label={`${shortlist.saved ? 'Remove' : 'Save'} ${profile.displayName} ${shortlist.saved ? 'from' : 'to'} shortlist`} onClick={shortlist.onToggle}>{shortlist.saved ? '♥ Saved' : '♡ Save'}</button>}
      </div>
      <div className="public-profile-card-body">
        <h3>{profile.displayName}, {profile.age}</h3>
        <p className="profile-code">Wivaah ID · {profile.profileCode}</p>
        {profile.city && <p className="public-profile-city">{profile.city}</p>}
        {facts.length > 0 && <div className="public-profile-facts">{facts.map((fact, index) => <span key={`${index}-${fact}`}>{fact}</span>)}</div>}
        <Link className="button button-primary public-summary-button" to={to ?? `/profiles/${profile.id}`}>{actionLabel}</Link>
      </div>
    </article>
  );
}
