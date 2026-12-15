import { Icon } from '../../dashboard/components/Icon';
import type { PublicProfile } from '../landing.types';
import { PublicProfileCard } from './PublicProfileCard';

export function PublicProfileGrid({ profiles }: { profiles: PublicProfile[] }) {
  return (
    <section id="profile-results" className="page-width public-profiles-section" aria-labelledby="profiles-heading">
      <div className="public-section-heading">
        <div>
          <h2 id="profiles-heading">Explore Approved Profiles</h2>
          <p>Browse sample public summaries. Private details stay private.</p>
        </div>
        <span className="results-count">Showing {profiles.length} sample {profiles.length === 1 ? 'profile' : 'profiles'}</span>
      </div>
      {profiles.length > 0 ? (
        <div className="public-profile-grid">{profiles.map((profile) => <PublicProfileCard key={profile.id} profile={profile} />)}</div>
      ) : (
        <div className="public-empty-state"><Icon name="search" size={22} /><strong>No sample profiles match those filters</strong><span>Try a different city, age group, or keyword.</span></div>
      )}
    </section>
  );
}
