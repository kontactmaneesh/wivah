# Tasks

## 1. Local admin identity and access

- [x] 1.1 Add the admin session method and decision/audit tables in a Prisma migration; verify `prisma validate`, migration application, and preservation of existing local users/profiles.
- [ ] 1.2 Add a local-only owner provisioning command that prompts for a password, creates one `ADMIN` account with an adaptive hash, and rejects a second or nonlocal run; verify no plaintext password appears in files, logs, or process arguments.
- [x] 1.3 Add isolated `/api/v1/admin` login, session, logout, rate limits, CSRF checks, role guard, and loopback/development gate; verify valid admin sign-in, generic failures, member/admin separation, expiry, sign-out, and remote/production rejection with API tests. Document setup and the pilot MFA exception in local docs.

## 2. Review and decision API

- [x] 2.1 Add paginated pending and all-profile status lists plus submitted-revision detail; verify admin access, draft detail exclusion, and unauthorized denial with API tests and OpenAPI updates.
- [x] 2.2 Add approve/request-changes/reject transitions and durable decision history in a transaction; verify required reasons, exact revision publication, stale/duplicate/self-review rejection, rollback on failure, and audit fields with database-backed tests. Update the decision log for the pilot boundary.
- [x] 2.3 Expose owner-only decision status and feedback; verify refresh, sign-in read-back, and cross-account privacy with API tests and OpenAPI updates.

## 3. Local member discovery and interfaces

- [x] 3.1 Add a signed-in local member search and summary projection for approved `PUBLIC` and `REGISTERED_USERS` revisions; verify filters/pagination, inactive/private/pending exclusion, guest route isolation, restricted fields, and initials fallback with API tests and OpenAPI updates.
- [ ] 3.2 Build the admin login, queue, review detail, confirmation, and decision history screens with Wivah components and tokens; verify keyboard navigation, visible status/error states, desktop/mobile layout, and no private content before authorization.
- [x] 3.3 Update My Profile/dashboard status and Discover Matches to show admin results and member-only summaries; verify the owner sees feedback, another local member finds an approved profile, guests cannot, and member-only cards do not offer unsupported shortlist actions. Update member-flow documentation and implementation status.

## 4. End-to-end integration

- [ ] 4.1 With PostgreSQL and API running, exercise two local accounts plus one admin from submit through decision and second-member search; verify both positive and negative decisions, guest exclusion, and audit read-back in browser and API checks.
- [x] 4.2 Run API and web builds, relevant automated tests, Prisma validation, OpenSpec strict validation, and `git diff --check`; record results and remaining pilot limitations in implementation status.

## Workflow follow-up

- Review and accept the proposal and pilot exception before starting the apply phase.
- Sync and archive the change after implementation and verification meet the project's review requirements.
