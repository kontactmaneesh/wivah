# Tasks

## 1. Approval

- [ ] 1.1 Obtain explicit owner approval before implementation. Confirm the four automatic notices, mobile inbox shortcut, retained history from activation and proposed read behavior. Record the decision and coordinate archive order with contact-change-notifications.

## 2. Storage and event delivery

- [ ] 2.1 Add Prisma recipient relation, notification records, unique event keys, history and unread indexes and activation boundary. Verify a local additive migration and compatible rollback against populated data.
- [ ] 2.2 Build the NestJS notification writer, type registry, safe templates and recipient-scoped retry from durable sources. Reject unregistered targets and exclude sensitive payloads and logs.
- [ ] 2.3 Connect all three committed admin decisions and confirmed correction submissions to the owner. Preserve the current draft service edits and transaction checks.
- [ ] 2.4 Cover initial submissions, repeated correction cycles, rollback, stale writes, simultaneous retries, interrupted delivery, restart and preservation of existing read timestamps in PostgreSQL integration tests.

## 3. API and privacy

- [ ] 3.1 Document list, target, read and read-all routes, response metadata and failures in OpenAPI and the API and database docs.
- [ ] 3.2 Implement session-scoped paging, counts, typed target resolution, CSRF-protected idempotent writes and snapshot bulk reads.
- [ ] 3.3 Verify guest, admin-only, expired session, foreign IDs, malformed cursor, CSRF, withdrawn access, private cache headers, simultaneous delivery during read-all and account isolation across pages.

## 4. Member interface

- [ ] 4.1 Add the shared React inbox client, session cleanup and refresh handling. Build the header bell, count, recent dropdown, mobile shortcut and sidebar destination using existing design tokens.
- [ ] 4.2 Build All and Unread, paging, timestamps, explicit read and read-all, loading, empty, retry and accessible focus handling.
- [ ] 4.3 Integrate owner selection and section focus in My Profile. Handle stale decisions, unavailable destinations, unsaved edits, navigation read confirmation and return to inbox without changing correction permissions.

## 5. Verification

- [ ] 5.1 Run local API, web, Prisma, OpenAPI and strict OpenSpec checks plus review, profile and session regression suites. Verify duplicate suppression and retention after later decisions and sign-in.
- [ ] 5.2 Exercise all four events through the bell and inbox in desktop and mobile browser journeys. Compare the three reviewed screens and check keyboard, screen reader announcements, Escape, focus restoration, 320 px reflow and 200% text.
- [ ] 5.3 Check query plans and refresh traffic with 500 and 10,000 synthetic profiles, long histories and ten concurrent members. Confirm bounded pages and no extra services.
- [ ] 5.4 Record local evidence and limitations in implementation status. Keep hosted verification and deployment under separate authorization.
