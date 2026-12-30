# Tasks

## 1. Review before implementation

- [x] 1.1 Record the owner's approved eligibility, privacy, independent-save, view-history and interaction decisions in docs/DECISION_LOG.md and align the change scenarios. Verify with openspec validate member-preference-recommendations --strict before implementation.
- [x] 1.2 Map all nine criteria to the profile field specification and privacy matrix, including missing preference fields, access boundaries, 30-day history deletion and legacy height bounds. Verify design.md contains the reviewed mapping.

## 2. Private preference storage and API

- [x] 2.1 Add Prisma migrations for versioned owner settings and history with indexes. Document compatibility and rehearse migration twice plus rollback on fictional draft, pending and published profiles with different height bounds. Verify original revisions remain intact.
- [x] 2.2 Implement authenticated preference reads and versioned writes with CSRF, reference validation and independent save. Update OpenAPI and test invalid bounds, clear, conflicting saves, forged ownership and review-state preservation against PostgreSQL.
- [x] 2.3 Reconcile legacy draft writes and previews. Test that saving an older draft cannot reset settings or expose private values through summaries, review or photos.

- [x] 2.4 Add the missing optional revision facts mapped in design.md, including structured language selections. Verify catalogue and enum validation, correction copies, moderation, opt-in defaults and public projection exclusions.

## 3. Shared editor and first setup

- [x] 3.1 Add the destination directly below My Profile in MemberLayout and reuse the editor from My Profile and the dashboard prompt. Verify active navigation, draft preservation, save, cancel, validation and return focus on desktop and mobile.
- [x] 3.2 Add explicit Required and Preferred choices and open values for supported criteria. Verify saved bounds, restrictive-filter guidance and failed saves with a keyboard and screen reader.

## 4. Recommendation calculation

- [x] 4.1 Implement current published eligibility and two-way Required checks and saved settings for both active, approved, published profiles with existing access policies. Test both directions, incomplete profiles, self exclusion, suspension, hidden fields and revoked photo permission.
- [x] 4.2 Record authorized opens and apply approved interaction rules. Test previews, denied views, repeated opens, deletion at the exact 30-day boundary, shortlist removal, pending and accepted interests in either direction and continued manual discovery and list access.
- [x] 4.3 Implement deterministic weights, freshness, comparison counts and safe reasons. Verify all nine weights, 20/35, zero evidence, sparse versus full coverage, bonus boundaries, cap and ties with fixed-clock fixtures.
- [x] 4.4 Serve paginated recommendations and update OpenAPI. Test owner isolation, session failure, stable ordering, safe reasons and forbidden-field absence in serialized responses.

## 5. Refresh and dashboard results

- [x] 5.1 Add derived result storage, 15-minute expiry, change invalidation and nightly recalculation. Document worker recovery and test concurrent edits, failed jobs, nightly execution and privacy changes against warm results.
- [x] 5.2 Connect MemberDashboardPage and the full list to authorized results. Verify setup, completion guidance, save and refresh, explanations, empty states, retry, edit, shortlist and return position with fictional members.
- [x] 5.3 Verify React and API integration with npm run build and relevant profile, discovery, shortlist, interest and photo suites. Check 320 px, desktop, zoom and keyboard journeys. Record verified scope and remaining rollout limits in docs/IMPLEMENTATION_STATUS.md.

## 6. Verification follow-up

- [x] 6.1 Align every displayed preference option with server validation, including OTHER and PREFER_NOT_TO_SAY. Test all UI catalogue values through API validation.
- [x] 6.2 Implement validated country, state and city location choices with legacy city-only compatibility. Cover Required and Preferred specificity and unknown facts.
- [x] 6.3 Reuse warm snapshot score data while rechecking current eligibility and privacy. Test warm reuse, freshness boundaries, invalidation and access changes without unnecessary score recomputation.
- [x] 6.4 Add focused regression coverage for findings 6.1–6.3, run API/web builds and integration/UI suites, validate OpenSpec strictly, and update docs/IMPLEMENTATION_STATUS.md.

## 7. Browser-level verification follow-up

- [x] 7.1 Add Playwright browser coverage for first-time preference setup, empty recommendations, failed recommendation load and retry, mobile preference editing, session failure/recovery, unsaved profile edits across section switches, and narrow-screen profile navigation.
- [x] 7.2 Run the Playwright journeys, focused regression tests, production builds and strict OpenSpec validation. Update verification evidence and docs/IMPLEMENTATION_STATUS.md.
