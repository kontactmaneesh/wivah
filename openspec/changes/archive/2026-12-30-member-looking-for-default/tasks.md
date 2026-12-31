# Tasks

## 1. Approval
- [x] 1.1 Review the selection prompt, confirmation flow and rollout against the mockup and record approved decisions in docs/DECISION_LOG.md.

## 2. Private choice
- [x] 2.1 Add nullable Prisma fields and rehearse migration on new and populated test PostgreSQL databases. Verify legacy data and rollback.
- [x] 2.2 Implement owner reads, suggestions, atomic confirmation and edits, version checks and OpenAPI updates. Test invalid requests, cross-account access, retries and legacy writes.

## 3. Matching
- [x] 3.1 Apply mutual confirmed category checks to fresh and cached recommendations and refresh snapshots on change.
- [x] 3.2 Test both directions, unconfirmed and incompatible pairs, privacy, unchanged scoring and accepted interest exclusion with a 36–36 Required fixture.

## 4. Member screens
- [x] 4.1 Add confirmation and change controls to preferences and Dashboard with accessible feedback, unsaved edit preservation and retry.
- [x] 4.2 Refresh preview, labels, links and personalized lists. Distinguish missing confirmation, no matches and failed requests.
- [x] 4.3 Implement member defaults, URL overrides, temporary notice, Use saved choice and Clear filters across discovery entry points.
- [x] 4.4 Verify suggestion preselection, “Select Bride or Groom” without an initial search, and “Complete Partner Preferences” after confirmation alone. Test eligibility in both directions with missing criteria.
- [x] 4.5 Test saved Groom with both categories populated and with only Bride results. Verify preview, label, empty state, link and search retain Groom. Repeat for saved Bride.

## 5. Verification
- [x] 5.1 Run API integration and UI regression suites plus desktop and mobile Playwright for both categories, ambiguous suggestions, manual override, refresh, paging, summary return, reset, sign-in and account switching.
- [x] 5.2 Check keyboard and VoiceOver behavior, guest defaults and privacy. Run production builds and strict OpenSpec validation. Record evidence and update implementation status.
