# member-shortlists Specification

## Purpose

Let signed-in Wivah members privately save eligible public profiles and return to them later without contacting the profile owner.

## Requirements

### Requirement: Members can save an eligible profile

The system SHALL let a signed-in eligible member save another currently discoverable public profile once. Saving SHALL remain private and SHALL NOT notify or contact the profile owner. Local fictional password-pilot accounts SHALL be eligible even while their own draft is incomplete.

#### Scenario: Save from dashboard, discovery, or summary
- **WHEN** a signed-in member selects Save on an eligible dashboard preview card, discovery card, or member public summary
- **THEN** the profile is added to that member's shortlist and the control shows a saved state on all three surfaces where that profile appears

#### Scenario: Save the same profile again
- **WHEN** the member repeats Save for an already shortlisted profile
- **THEN** there is still exactly one saved entry and the interface remains in the saved state

#### Scenario: Ineligible target or own profile
- **WHEN** a member attempts to save their own profile or a profile that is no longer eligible for public discovery
- **THEN** no shortlist entry is created and the response does not reveal restricted profile fields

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

### Requirement: Shortlists are private and require authorization

The system SHALL associate each shortlist with its owning account, require a valid member session for shortlist reads and changes, and reject cross-account access. Save and remove actions SHALL use the existing write-request protection. Guest search and summaries SHALL remain read-only.

#### Scenario: Signed-out visitor or expired session
- **WHEN** a visitor without a valid session requests a shortlist or attempts to save or remove a profile
- **THEN** the action is rejected and no private shortlist data is returned

#### Scenario: Different account
- **WHEN** one member reads Shortlisted or removes an entry
- **THEN** only that member's entries are returned or changed, with no other member's saved state disclosed

#### Scenario: Guest profile card
- **WHEN** a signed-out visitor opens guest search or a public profile summary
- **THEN** the page does not expose a working shortlist control or saved state

#### Scenario: Shortlist service fails
- **WHEN** saving, removing, or loading shortlist state fails for a reason other than an expired session
- **THEN** the member receives retryable feedback and the interface does not claim the requested change succeeded
