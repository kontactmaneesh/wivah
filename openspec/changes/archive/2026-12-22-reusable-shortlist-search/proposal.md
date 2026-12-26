# Proposal

## Why

Shortlisted currently paginates saved profiles without a way to find a particular entry as the list grows. Members need a consistent way to search and navigate saved profiles, using the same reusable list controls as other profile-list pages.

## What Changes

- Add search across the member's full saved-profile set by display name, city, and profession.
- Show 10 matching saved profiles per page; changing the search resets pagination to the first page.
- Preserve search and page state when a member opens a summary and returns to Shortlisted.
- Establish reusable, accessible search and pagination controls for profile-list pages, with page-specific fields and behavior supplied by each consumer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-shortlists`: define shortlist search, page size, navigation, and state preservation.

## Impact

The Shortlisted page, authenticated shortlist API, and shared web UI controls are affected. The API will accept an optional `search` query and apply it across saved profiles before pagination. No database schema change is expected. Existing shortlist privacy, authorization, save/remove behavior, and profile-summary field restrictions continue to apply. Matching and shared-control adoption are specified in `design.md`. The approved local-pilot decisions in `docs/DECISION_LOG.md` (2026-12-20 — Private member shortlists) remain in force; production eligibility for unverified contacts remains open and is outside this change.
