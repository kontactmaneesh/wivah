# Spec Delta

## MODIFIED Requirements

### Requirement: Members can revisit and remove saved profiles

The system SHALL provide a Shortlisted destination that lists the current member's saved profiles, lets the member search those profiles by display name, city, or profession, open permitted summaries, and remove saved profiles. Search SHALL apply across the member's full saved-profile set before pagination, with 10 results per page. Saved state SHALL persist across refreshes and sign-in sessions.

#### Scenario: Revisit a saved profile
- **WHEN** the member opens Shortlisted after saving a profile and later refreshing or signing in again
- **THEN** the saved profile appears with its current permitted public summary and a View summary action, with no more than 10 results on the page

#### Scenario: Search all saved profiles
- **WHEN** the member enters a name, city, or profession search term
- **THEN** Shortlisted shows all matching saved profiles across the full saved set, not only profiles already loaded for the current page

#### Scenario: Search with no matches
- **WHEN** the member's search term matches no saved profile
- **THEN** Shortlisted shows a clear no-results state and lets the member clear the search

#### Scenario: Change search after navigating pages
- **WHEN** the member changes or clears the search while on any results page
- **THEN** the updated results start on page 1

#### Scenario: Navigate paginated search results
- **WHEN** more than 10 saved profiles match the current search
- **THEN** the member can move between pages, each containing at most 10 profiles, and the current search remains applied

#### Scenario: Return from a saved profile summary
- **WHEN** the member opens a saved profile summary from a filtered results page and returns to Shortlisted
- **THEN** the previous search term and page are restored

#### Scenario: Remove a saved profile
- **WHEN** the member removes an entry from Shortlisted, a dashboard preview card, a discovery card, or a member summary
- **THEN** it disappears from the shortlist and all member save controls show the unsaved state

#### Scenario: Empty shortlist
- **WHEN** the member has no saved profiles
- **THEN** Shortlisted shows a clear empty state and a route to Discover Matches

#### Scenario: Saved profile becomes unavailable
- **WHEN** a saved profile is no longer approved, published, active, or publicly visible
- **THEN** Shortlisted shows a generic unavailable entry with a remove action and no restricted profile facts, photo, or View summary action

#### Scenario: Development portrait or missing photo
- **WHEN** a saved public summary has an AI illustrative portrait or no permitted portrait
- **THEN** Shortlisted preserves the existing AI sample label or neutral initials fallback and never presents the illustration as the member's approved photo

