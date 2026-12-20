import { Link } from 'react-router-dom';
import type { PublicProfileSummary } from '../landing.types';
import { getIllustrativePortrait } from '../illustrativePortraits';

function initialsFor(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase();
}

export function PublicProfileCard({ profile, to, actionLabel = 'View Summary', shortlist }: { profile: PublicProfileSummary; to?: string; actionLabel?: string; shortlist?: { saved: boolean; disabled: boolean; onToggle: () => void } }) {
  const facts = [profile.profession, profile.highestQualification].filter((value): value is string => Boolean(value));
  const portrait = getIllustrativePortrait(profile.id);

  return (
    <article className="public-profile-card">
      <div className="public-profile-photo-wrap">
        {portrait ? (
          <img className="public-profile-photo" src={portrait} alt="AI-generated illustrative portrait for demo use; not the profile owner." loading="lazy" />
        ) : (
          <span className="public-profile-initials" aria-hidden="true">{initialsFor(profile.displayName)}</span>
        )}
        <span className="approved-label"><span aria-hidden="true">✓</span> Approved public summary</span>
        {shortlist && <button className="shortlist-card-control" type="button" disabled={shortlist.disabled} aria-pressed={shortlist.saved} aria-label={`${shortlist.saved ? 'Remove' : 'Save'} ${profile.displayName} ${shortlist.saved ? 'from' : 'to'} shortlist`} onClick={shortlist.onToggle}>{shortlist.saved ? '♥ Saved' : '♡ Save'}</button>}
        {portrait && <span className="ai-sample-label">AI sample image</span>}
      </div>
      <div className="public-profile-card-body">
        <h3>{profile.displayName}, {profile.age}</h3>
        {profile.city && <p className="public-profile-city">{profile.city}</p>}
        {facts.length > 0 && <div className="public-profile-facts">{facts.map((fact, index) => <span key={`${index}-${fact}`}>{fact}</span>)}</div>}
        <Link className="button button-primary public-summary-button" to={to ?? `/profiles/${profile.id}`}>{actionLabel}</Link>
      </div>
    </article>
  );
}
