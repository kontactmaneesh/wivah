import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GuestSearchForm } from './components/GuestSearchForm';
import { HowItWorksSection, LandingFooter, TrustSection } from './components/LandingStorySections';
import { LandingHero } from './components/LandingHero';
import { PublicHeader } from './components/PublicHeader';
import { PublicProfileGrid } from './components/PublicProfileGrid';
import { INITIAL_GUEST_FILTERS } from './landing.constants';
import type { GuestSearchFilters } from './landing.types';
import { scrollToPageSection } from './landing.utils';
import { usePublicProfileSearch } from './hooks/usePublicProfileSearch';

export function LandingPage() {
  const location = useLocation();
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_GUEST_FILTERS);
  const [page, setPage] = useState(1);
  const { profiles, meta, isLoading, error, retry } = usePublicProfileSearch(appliedFilters, page);

  useEffect(() => {
    if (location.hash) {
      window.requestAnimationFrame(() => scrollToPageSection(location.hash.slice(1)));
    }
  }, [location.hash]);

  function applySearch(filters: GuestSearchFilters) {
    setAppliedFilters({ ...filters });
    setPage(1);
    window.requestAnimationFrame(() => scrollToPageSection('profile-results'));
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    window.requestAnimationFrame(() => scrollToPageSection('profile-results'));
  }

  return (
    <div className="public-site">
      <PublicHeader showSectionNavigation />
      <main>
        <LandingHero />
        <GuestSearchForm onSearch={applySearch} onReset={() => applySearch(INITIAL_GUEST_FILTERS)} isSearching={isLoading} />
        <PublicProfileGrid
          profiles={profiles}
          meta={meta}
          isLoading={isLoading}
          error={error}
          onRetry={retry}
          onPageChange={changePage}
        />
        <HowItWorksSection />
        <TrustSection />
      </main>
      <LandingFooter />
    </div>
  );
}
