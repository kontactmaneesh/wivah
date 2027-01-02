# Tasks

## 1. Approval and baseline

- [x] 1.1 Owner approved the two events, automatic in-app delivery, activation boundary, generic history and withdrawal behavior. Recorded in docs/DECISION_LOG.md.
- [x] 1.2 Confirmed review inbox and archive commits on the branch. Created clean local wivah_dev_v2, preserving wivah_dev and its data. Applied all 22 existing migrations with Prisma migrate deploy and verified checksums on the new database. No published migration file or migration history was edited.

## 2. Persistence and delivery

- [x] 2.1 Add typed interest targets, constraints, activation state and indexes. Applied to clean wivah_dev_v2. A disposable PostgreSQL run applied the migration over a populated, already-read review notice and verified its recipient, profile/revision target and timestamps unchanged; the disposable database was dropped in teardown. No published migration changed.
- [x] 2.2 Connect committed sends and acceptances to owner-scoped delivery. PostgreSQL integration verified correct recipient direction, no send confirmation, concurrent duplicate-send protection, committed acceptance, and exclusion of failed/declined/withdrawn outcomes.
- [x] 2.3 Extend bounded recovery for both events. Integration removed both event rows, restarted the API, verified original-time recovery exactly once, preserved readAt on retries, and suppressed missing received events after decline/withdrawal. A focused service test verifies review and interest recovery share 50 writes plus one lookahead.

## 3. API and member experience

- [x] 3.1 Extend target resolution and OpenAPI. Integration verified session requirement, owner/participant scope, current visibility, CSRF on read mutation and sensitive-field exclusion. The OpenAPI 3.1 YAML parsed successfully and includes the interest target/entry routes.
- [x] 3.2 Render both events in the shared bell and inbox. Desktop/mobile browser regression covers review and interest events, All/Unread, paging, unread counts, single/bulk read, stale targets and retry states.
- [x] 3.3 Resolve the exact Received or Sent row on click and direct entry. Desktop/mobile browser journeys verified exact entry, focus, read confirmation and accepted current state. Contact details remain behind existing separate consent controls.

## 4. Verification and documentation

- [x] 4.1 Exercise two-member desktop and mobile journeys, keyboard and accessibility checks, concurrent acceptance versus withdrawal, and existing interest and review regressions. Playwright verified interest navigation/focus at 320 px on desktop and mobile projects; the PostgreSQL interest suite covers acceptance/withdrawal race behavior and review regression.
- [x] 4.2 Check indexed recovery and page traffic at 500 and 10,000 profiles with ten concurrent members. Interest recovery direction queries used sender/recipient indexes at 10,000; notification list plans returned 21 rows by index, with ten simultaneous local requests at 23 ms and 24 ms in this synthetic run. No services were added.
- [x] 4.3 Verify API/web builds, Prisma validation and 23 applied migrations on wivah_dev_v2, OpenAPI parsing, strict OpenSpec validation and diff whitespace. Updated API, database, decision history and implementation status documentation with local evidence and limits.
