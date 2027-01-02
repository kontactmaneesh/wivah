# Tasks

## 1. Approval

- [x] 1.1 Owner approval and the four events, mobile inbox behavior, retention and read behavior are recorded in docs/DECISION_LOG.md. The separate contact-change change remains active and independent.

## 2. Storage and event delivery

- [x] 2.1 Added notification and recovery-boundary tables, recipient relation, unique event keys and indexes. Applied additive migrations to the local development database.
- [x] 2.2 Build the NestJS notification writer, type registry, safe templates and recipient-scoped retry from durable sources. Reject unregistered targets and exclude sensitive payloads and logs.
- [x] 2.3 Connected all three admin decisions and confirmed correction submissions to the owner after their database transactions commit. Initial submissions do not generate notices.
- [x] 2.4 Verified in apps/api/test/password-pilot.test.mjs on disposable PostgreSQL. Initial and stale submissions and rolled-back reviews emitted nothing. Two correction cycles and approval survived injected delivery failures. A fresh API process recovered missing events during concurrent reads, preserving the original read timestamp and exactly five notices after retry.

## 3. API and privacy

- [x] 3.1 Document list, target, read and read-all routes, response metadata and failures in OpenAPI and the API and database docs.
- [x] 3.2 Implement session-scoped paging, counts, typed target resolution, CSRF-protected idempotent writes and snapshot bulk reads.
- [x] 3.3 Verify guest, admin-only, expired session, foreign IDs, malformed cursor, CSRF, withdrawn access, private cache headers, simultaneous delivery during read-all and account isolation across pages.

## 4. Member interface

- [x] 4.1 Add the shared React inbox client, session cleanup and refresh handling. Build the header bell, count, recent dropdown, mobile shortcut and sidebar destination using existing design tokens.
- [x] 4.2 Build All and Unread, paging, timestamps, explicit read and read-all, loading, empty, retry and accessible focus handling.
- [x] 4.3 Integrate owner selection and section focus in My Profile. Handle stale decisions, unavailable destinations, unsaved edits, navigation read confirmation and return to inbox without changing correction permissions.

## 5. Verification

- [x] 5.1 Run local API, web, Prisma, OpenAPI and strict OpenSpec checks plus review, profile and session regression suites. Verify duplicate suppression and retention after later decisions and sign-in.
- [x] 5.2 Exercise all four events through the bell and inbox in desktop and mobile browser journeys. Compare the three reviewed screens and check keyboard, screen reader announcements, Escape, focus restoration, 320 px reflow and 200% text.
- [x] 5.3 Check query plans and refresh traffic with 500 and 10,000 synthetic profiles, long histories and ten concurrent members. Confirm bounded pages and no extra services.
- [x] 5.4 Record local evidence and limitations in implementation status. Keep hosted verification and deployment under separate authorization.

## Local verification record

[Implementation status](../../../docs/IMPLEMENTATION_STATUS.md#member-review-notifications--verified-locally-on-featuremember-review-notifications) records the regression counts, browser coverage, query plans, refresh results and accessibility limits.
