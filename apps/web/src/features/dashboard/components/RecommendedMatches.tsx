import type { MatchProfile } from '../dashboard.types';
import { Icon } from './Icon';

interface RecommendedMatchesProps {
  profiles: MatchProfile[];
  savedProfileIds: string[];
  onToggleSaved: (profileId: string) => void;
  onViewProfile: (profile: MatchProfile) => void;
}

function RecommendedMatchCard({ profile, isSaved, onToggleSaved, onViewProfile }: {
  profile: MatchProfile;
  isSaved: boolean;
  onToggleSaved: (profileId: string) => void;
  onViewProfile: (profile: MatchProfile) => void;
}) {
  return (
    <article className="match-card panel">
      <div className="match-photo-wrap">
        <img className="match-photo" src={profile.image} alt={`Sample profile portrait for ${profile.name}`} loading="lazy" />
        <span className="score-pill"><span className="score-mark">✦</span>{profile.score}% <small>alignment</small></span>
        <button className={`save-button ${isSaved ? 'save-button-active' : ''}`} type="button" aria-label={`${isSaved ? 'Remove' : 'Add'} ${profile.name} ${isSaved ? 'from' : 'to'} shortlist`} aria-pressed={isSaved} onClick={() => onToggleSaved(profile.id)}>
          <Icon name="heart" size={17} />
        </button>
      </div>
      <div className="match-card-content">
        <div className="match-name-row"><h3>{profile.name}, {profile.age}</h3><span className="sample-mini">Sample</span></div>
        <p className="match-location"><Icon name="pin" size={13} />{profile.city}</p>
        <div className="match-details">
          <span><Icon name="briefcase" size={13} />{profile.profession}</span>
          <span><Icon name="education" size={13} />{profile.education}</span>
        </div>
        <div className="match-reasons" aria-label="Preference match reasons">
          {profile.reasons.map((reason) => <span key={reason}><Icon name="check" size={13} />{reason}</span>)}
        </div>
        <button className="button button-primary match-view-button" type="button" onClick={() => onViewProfile(profile)}>View profile</button>
      </div>
    </article>
  );
}

export function RecommendedMatches({ profiles, savedProfileIds, onToggleSaved, onViewProfile }: RecommendedMatchesProps) {
  return (
    <section id="recommendations" className="recommendations-section" aria-labelledby="recommendations-title">
      <div className="section-heading-row">
        <div>
          <div className="section-title-line"><h2 id="recommendations-title">Recommended matches for you</h2><span className="sample-tag">Sample data</span></div>
          <p>Based on your stated preferences, not a prediction of relationship success.</p>
        </div>
        <a className="text-link" href="#recommendations">View all matches <Icon name="arrow" size={14} /></a>
      </div>
      {profiles.length > 0 ? (
        <div className="match-grid">
          {profiles.map((profile) => (
            <RecommendedMatchCard key={profile.id} profile={profile} isSaved={savedProfileIds.includes(profile.id)} onToggleSaved={onToggleSaved} onViewProfile={onViewProfile} />
          ))}
        </div>
      ) : (
        <div className="empty-state panel">
          <span className="empty-state-icon"><Icon name="search" size={20} /></span>
          <strong>No sample matches found</strong>
          <span>Try a different name, city, profession, or qualification.</span>
        </div>
      )}
    </section>
  );
}
