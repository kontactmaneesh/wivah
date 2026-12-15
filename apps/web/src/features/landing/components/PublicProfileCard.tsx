import { Link } from 'react-router-dom';
import type { PublicProfile } from '../landing.types';

export function PublicProfileCard({ profile }: { profile: PublicProfile }) {
  return (
    <article className="public-profile-card">
      <div className="public-profile-photo-wrap">
        <img className="public-profile-photo" src={profile.image} alt={`Sample portrait for ${profile.name}`} loading="lazy" />
        <span className="approved-label"><span aria-hidden="true">✓</span> Approved · Sample</span>
      </div>
      <div className="public-profile-card-body">
        <h3>{profile.name}, {profile.age}</h3>
        <p className="public-profile-city">{profile.city}</p>
        <div className="public-profile-facts"><span>{profile.profession}</span><span>{profile.education}</span></div>
        <Link className="button button-primary public-summary-button" to={`/profiles/${profile.id}`}>View Summary</Link>
      </div>
    </article>
  );
}
