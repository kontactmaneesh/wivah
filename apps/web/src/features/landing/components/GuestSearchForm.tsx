import { useState, type FormEvent } from 'react';
import { Icon } from '../../dashboard/components/Icon';
import { ActionButton } from '../../../components/ui/ActionButton';
import { AGE_RANGE_OPTIONS, INITIAL_GUEST_FILTERS, PROFILE_CATEGORY_OPTIONS } from '../landing.constants';
import type { GuestSearchFilters } from '../landing.types';

interface GuestSearchFormProps {
  onSearch: (filters: GuestSearchFilters) => void;
  isSearching: boolean;
  initialFilters?: GuestSearchFilters;
  note?: string;
  onReset?: () => void;
}

export function GuestSearchForm({ onSearch, isSearching, initialFilters = INITIAL_GUEST_FILTERS, note, onReset }: GuestSearchFormProps) {
  const [filters, setFilters] = useState(initialFilters);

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
          <input value={filters.city} onChange={(event) => updateFilter('city', event.target.value)} maxLength={100} placeholder="e.g. Bengaluru" />
        </label>
        <label className="guest-field guest-keyword-field">
          <span>Profession or Education</span>
          <input value={filters.keyword} onChange={(event) => updateFilter('keyword', event.target.value)} maxLength={100} placeholder="e.g. Engineer, MBA, Designer…" />
        </label>
        <div className="guest-search-actions">
          <ActionButton className="guest-search-button" type="submit" busy={isSearching}>
            <Icon name="search" size={15} /> {isSearching ? 'Searching…' : 'Search'}
          </ActionButton>
          {onReset && <ActionButton type="button" variant="outline" onClick={onReset} disabled={isSearching}>Clear filters</ActionButton>}
        </div>
      </form>
      <p className="guest-search-note">{note ?? 'Guest results show public profile summaries only. Sign in to express interest or shortlist someone.'}</p>
    </section>
  );
}
