import { Icon } from '../../dashboard/components/Icon';
import { ActionButton } from '../../../components/ui/ActionButton';
import type { PublicProfileSearchMeta, PublicProfileSummary } from '../landing.types';
import { PublicProfileCard } from './PublicProfileCard';

interface PublicProfileGridProps {
  profiles: PublicProfileSummary[];
  meta: PublicProfileSearchMeta;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  summaryPath?: (profileId: string) => string;
  memberMode?: boolean;
  shortlist?: (profile: PublicProfileSummary) => { saved: boolean; disabled: boolean; onToggle: () => void };
}

export function PublicProfileGrid({ profiles, meta, isLoading, error, onRetry, onPageChange, summaryPath, memberMode = false, shortlist }: PublicProfileGridProps) {
  const firstResult = meta.totalItems === 0 ? 0 : (meta.page - 1) * meta.pageSize + 1;
  const lastResult = firstResult === 0 ? 0 : firstResult + profiles.length - 1;

  return (
    <section id="profile-results" className="page-width public-profiles-section" aria-labelledby="profiles-heading">
      {!memberMode && <div className="public-section-heading">
        <div>
          <h2 id="profiles-heading">Explore Approved Profiles</h2>
          <p>Browse public profile summaries. Private details stay private.</p>
        </div>
        {!isLoading && !error && <span className="results-count">{meta.totalItems === 0 ? 'No profiles found' : `Showing ${firstResult}–${lastResult} of ${meta.totalItems}`}</span>}
      </div>}
      {isLoading ? (
        <div className="public-empty-state" role="status" aria-live="polite">
          <span className="loading-indicator" aria-hidden="true" />
          <strong>Loading public profiles…</strong>
          <span>Applying your search preferences.</span>
        </div>
      ) : error ? (
        <div className="public-empty-state public-error-state" role="alert">
          <Icon name="help" size={22} />
          <strong>Profiles are temporarily unavailable</strong>
          <span>{error}</span>
          <ActionButton variant="outline" type="button" onClick={onRetry}>Try again</ActionButton>
        </div>
      ) : profiles.length > 0 ? (
        <div className="public-profile-grid">{profiles.map((profile) => <PublicProfileCard key={profile.id} profile={profile} to={summaryPath?.(profile.id)} actionLabel={memberMode ? 'View summary' : undefined} shortlist={shortlist?.(profile)} />)}</div>
      ) : (
        <div className="public-empty-state" role="status"><Icon name="search" size={22} /><strong>No public profiles match those filters</strong><span>Try a different city, age group, or profession or education keyword.</span></div>
      )}
      {!isLoading && !error && meta.totalPages > 1 && (
        <nav className="public-pagination" aria-label="Public profile results pages">
          <ActionButton variant="outline" type="button" disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)}>Previous</ActionButton>
          <span>Page {meta.page} of {meta.totalPages}</span>
          <ActionButton variant="outline" type="button" disabled={meta.page >= meta.totalPages} onClick={() => onPageChange(meta.page + 1)}>Next</ActionButton>
        </nav>
      )}
    </section>
  );
}
