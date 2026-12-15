import type { GuestSearchFilters, PublicProfile } from './landing.types';

export function getGuestProfileCities(profiles: PublicProfile[]) {
  return [...new Set(profiles.map((profile) => profile.city))].sort((a, b) => a.localeCompare(b));
}

export function filterGuestProfiles(profiles: PublicProfile[], filters: GuestSearchFilters) {
  const [minimumAge, maximumAge] = filters.ageRange
    ? filters.ageRange.split('-').map(Number)
    : [0, Number.POSITIVE_INFINITY];
  const keyword = filters.keyword.trim().toLocaleLowerCase();

  return profiles.filter((profile) => {
    if (profile.category !== filters.category) return false;
    if (profile.age < minimumAge || profile.age > maximumAge) return false;
    if (filters.city && profile.city !== filters.city) return false;

    const searchableText = `${profile.profession} ${profile.education}`.toLocaleLowerCase();
    return !keyword || searchableText.includes(keyword);
  });
}

export function scrollToPageSection(sectionId: string) {
  document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
