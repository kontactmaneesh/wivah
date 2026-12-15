import { useState, type FormEvent } from 'react';
import { Icon } from '../../dashboard/components/Icon';
import { AGE_RANGE_OPTIONS, INITIAL_GUEST_FILTERS, PROFILE_CATEGORY_OPTIONS } from '../landing.constants';
import type { GuestSearchFilters, PublicProfile } from '../landing.types';
import { getGuestProfileCities } from '../landing.utils';

interface GuestSearchFormProps {
  profiles: PublicProfile[];
  onSearch: (filters: GuestSearchFilters) => void;
}

export function GuestSearchForm({ profiles, onSearch }: GuestSearchFormProps) {
  const [filters, setFilters] = useState(INITIAL_GUEST_FILTERS);
  const cities = getGuestProfileCities(profiles);

  function updateFilter<Key extends keyof GuestSearchFilters>(key: Key, value: GuestSearchFilters[Key]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(filters);
  }

  return (
    <section id="browse" className="page-width guest-search-section" aria-label="Search public profiles">
      <form className="guest-search-form" onSubmit={handleSubmit}>
        <label className="guest-field">
          <span>Looking For</span>
          <select value={filters.category} onChange={(event) => updateFilter('category', event.target.value as GuestSearchFilters['category'])}>
            {PROFILE_CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="guest-field">
          <span>Age Group</span>
          <select value={filters.ageRange} onChange={(event) => updateFilter('ageRange', event.target.value)}>
            {AGE_RANGE_OPTIONS.map((option) => <option key={option.value || 'any'} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="guest-field guest-city-field">
          <span>City</span>
          <select value={filters.city} onChange={(event) => updateFilter('city', event.target.value)}>
            <option value="">All Cities</option>
            {cities.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
        <label className="guest-field guest-keyword-field">
          <span>Profession or Education</span>
          <input value={filters.keyword} onChange={(event) => updateFilter('keyword', event.target.value)} placeholder="e.g. Engineer, MBA, Designer…" />
        </label>
        <button className="button button-primary guest-search-button" type="submit"><Icon name="search" size={15} /> Search</button>
      </form>
      <p className="guest-search-note">Guest results show public profile summaries only. Sign in to express interest or shortlist someone.</p>
    </section>
  );
}
