# Tasks

## 1. Shortlist API search and pagination

- [x] 1.1 Add an optional validated `search` query to the authenticated shortlist list endpoint; apply trimmed, case-insensitive partial matching to permitted display name, city, and profession fields before count and pagination, and verify with API coverage for each field, combined matches, empty results, and 10-item page metadata.
- [x] 1.2 Keep unavailable-profile projection, ownership isolation, and existing authorization behavior intact while adding search; verify private/unavailable records do not expose restricted facts and existing shortlist regression checks pass.
- [x] 1.3 Update the API/OpenAPI contract for `search` and the fixed 10-item page size; verify the generated or served API documentation describes the optional query and response metadata.

## 2. Reusable profile-list controls

- [x] 2.1 Add reusable accessible search-field and pagination controls with page-specific labels, values, and callbacks; verify keyboard operation, accessible names, focus visibility, and 44 px primary targets.
- [x] 2.2 Refactor guest and member discovery lists to use the shared pagination control and shared search-field controls without changing their category, age, city, or profession/education filters; verify existing search, clear, and page navigation behavior remains intact.
- [x] 2.3 Add or update web checks for the shared controls and discovery consumers, including narrow viewport reflow; verify the web production build succeeds.

## 3. Shortlisted search and route state

- [x] 3.1 Add the Shortlisted search form using the shared search control and request the API with the current search term and a fixed page size of 10; verify matching applies across saved profiles and changing/clearing search resets to page 1.
- [x] 3.2 Use shared pagination in Shortlisted and preserve `search` plus `page` in list URLs and summary return links; verify refresh, page navigation, and summary return restore the previous result view.
- [x] 3.3 Preserve existing loading, error/retry, empty-shortlist, no-results, unavailable-profile, and remove states; verify removing an entry updates the list and respects privacy-safe unavailable rendering.
- [x] 3.4 Update relevant implementation documentation and OpenSpec task evidence; verify the documented local review steps cover guest search, member discovery, and Shortlisted.

## 4. Integration verification

- [x] 4.1 Run API and web builds, shortlist API regression checks, relevant web checks, strict OpenSpec validation, and `git diff --check`; record results and resolve any failures.
- [x] 4.2 Review guest, member-discovery, and Shortlisted routes at desktop and mobile widths; verify reusable controls remain visually consistent and no route has horizontal overflow.
