import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GuestSearchForm } from './components/GuestSearchForm';
import { LandingFooter } from './components/LandingStorySections';
import { HowItWorksSection } from './components/LandingStorySections';
import { TrustSection } from './components/LandingStorySections';
import { LandingHero } from './components/LandingHero';
import { PublicHeader } from './components/PublicHeader';
import { PublicProfileGrid } from './components/PublicProfileGrid';
import { INITIAL_GUEST_FILTERS } from './landing.constants';
import type { GuestSearchFilters } from './landing.types';
import { filterGuestProfiles, scrollToPageSection } from './landing.utils';
import { publicProfiles } from './publicProfiles';

export function LandingPage() {
  const location = useLocation();
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_GUEST_FILTERS);
  const visibleProfiles = useMemo(
    () => filterGuestProfiles(publicProfiles, appliedFilters),
    [appliedFilters],
  );

  useEffect(() => {
    if (location.hash) {
      window.requestAnimationFrame(() => scrollToPageSection(location.hash.slice(1)));
    }
  }, [location.hash]);

  function applySearch(filters: GuestSearchFilters) {
    setAppliedFilters(filters);
    window.requestAnimationFrame(() => scrollToPageSection('profile-results'));
  }

  return (
    <div className="public-site">
      <PublicHeader showSectionNavigation />
      <main>
        <LandingHero />
        <GuestSearchForm profiles={publicProfiles} onSearch={applySearch} />
        <PublicProfileGrid profiles={visibleProfiles} />
        <HowItWorksSection />
        <TrustSection />
      </main>
      <LandingFooter />
    </div>
  );
}
