## 1. Private upload
- [x] 1.1 Define Prisma migration, revision binding, slot accounting, API contracts and private R2 configuration.
- [x] 1.2 Implement owner authorization, atomic five-slot reservations, signed uploads, confirmation and cancellation.
- [x] 1.3 Validate files, strip metadata and generate derivatives through durable PostgreSQL jobs. Reuse the email outbox claim pattern in a NestJS photo worker with atomic claims, lease recovery, token-guarded completion and backoff. Fail processing after three failures. Persist the daily 24-hour expiration sweep and retry each source deletion independently.
- [x] 1.4 Build My Profile photo picker, private preview, privacy notice, progress, status and recovery messages.
- [x] 1.5 Extend 1.1 with a Prisma photo_jobs migration, unique keys, due and lease indexes, an immediately due daily sweep and backfill for processing attempts and expired sources.
- [x] 1.6 Extend 1.2 to atomically confirm an unexpired upload and enqueue one processing job bound to immutable bytes. Make duplicate confirmation idempotent.

## 2. Review and display
- [x] 2.1 Add audited admin photo queue and decisions with self-review prevention and required rejection feedback.
- [x] 2.2 Add gallery ordering, primary selection, replacement, removal and individual guest consent.
- [x] 2.3 Enforce revision and viewer permissions, short-lived reads, revocation and public eligibility in search and direct summaries.
- [x] 2.4 Connect Discover, dashboard, shortlist and summaries to permitted thumbnails, gallery and initials.

## 3. Acceptance
- [x] 3.1 Test quota races, file validation, cleanup, review conflicts, owner isolation, shared links and visibility changes. Use isolated PostgreSQL tests for migration backfill, duplicate confirmation, competing claims, restart recovery, stale completion, removal during processing, three failed attempts, overdue sweeps, missing objects and independent deletion retries.
- [x] 3.2 Verify desktop and mobile journeys, keyboard controls, announcements and error recovery with synthetic portraits.
- [x] 3.3 Update API, operations and implementation records with build, integration and strict validation results. Document worker rollout, restart recovery and cleanup retry checks.
