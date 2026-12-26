# Design

## Context

See `proposal.md` for motivation and `specs/member-shortlists/spec.md` for observable behavior. Shortlisted currently requests one page of 12 entries from the authenticated API and keeps only `page` in the URL. Guest and member discovery already use the same profile grid and filter form, but their pagination markup is embedded in the grid and shortlist pagination is separate.

## Goals / Non-Goals

**Goals:**

- Make search and pagination controls reusable across public, member-discovery, and saved-profile lists while retaining each page's own search fields.
- Ensure Shortlisted searches server-side across the member's saved set before slicing pages.
- Keep filters and page in navigable URLs so summary return and refresh restore the same result view.
- Preserve current API authorization, public-summary projection, unavailable-entry handling, and save/remove semantics.

**Non-Goals:**

- Add sorting, recommendation ranking, new saved-profile actions, or a database migration.
- Change guest search fields, shortlist eligibility, or public visibility rules.
- Build a single universal filter form that imposes identical fields on every page.

## Decisions

### Reuse controls, compose page-specific forms

Add shared UI controls for an accessible text search field and pagination navigation. Use those controls in the existing guest/member discovery list and Shortlisted. Keep form composition and field meaning with each page: discovery retains Bride/Groom, age, city, and profession/education; Shortlisted has one search across name, city, and profession. This reuses interaction and accessibility behavior without coupling unrelated domain filters. Alternatives considered: keep page-specific controls (duplicates behavior and accessibility fixes), or build one universal form (forces unrelated fields and semantics together).

### Search on the authenticated API before pagination

Extend the shortlist list query with a trimmed `search` term. Match it case-insensitively against only fields present in the permitted public summary: display name, city, and profession. Apply the match to the member-owned shortlist relation before count and page selection. Use a fixed page size of 10 for Shortlisted, and return metadata from the filtered set. The API continues to return only existing permitted summary fields or the existing generic unavailable entry. Alternatives considered: fetch all saved entries and filter in the browser (unbounded transfer and incomplete if only one page is fetched), or filter the current 12-row page (incorrect results).

### Keep search and page in the URL

Represent shortlist state as `search` and `page` query parameters. Submitting or clearing search sets page to 1; moving pages retains search. Include both values in the member-summary return path validation and link, so browser refresh and returning from a summary restore the same view. Omit empty search and page 1 from the URL for a concise default route. Alternatives considered: component-only state (lost on refresh and summary navigation) or local storage (stale cross-route state and harder-to-share links).

### Stable ordering and empty/out-of-range behavior

Retain the current newest-saved-first ordering with profile ID as a deterministic tie-breaker. Count and page the filtered results using that ordering. If removals make the requested page exceed the new last page, replace the URL with the last valid page; if the result set is empty, show the appropriate empty or no-results message and offer clear search when a term is active.

## Risks / Trade-offs

- [Search may scan many saved profiles] → Apply the search in the database relation query, cap the search term length, and keep the existing page limit; assess indexes if real usage shows slow queries.
- [Shared-control refactor could alter discovery layout or keyboard behavior] → Preserve current labels and interactions and verify landing, member discovery, and shortlist at desktop and mobile widths.
- [A profile can become unavailable between search and summary navigation] → Continue to resolve summaries through the existing privacy-filtered service and retain the generic unavailable state.

## Migration Plan

No persisted data or schema migration is required. Deploy the API query support and shared web controls together. The `search` parameter is optional, so existing clients continue to receive the default unfiltered page. Rollback can revert the API and web changes without data cleanup; saved entries remain unchanged.

## Open Questions

None. Matching is defined as trimmed, case-insensitive partial text matching over the three approved summary fields.
