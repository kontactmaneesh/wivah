# Design

## Context

See [proposal.md](proposal.md). The `Profile`/`ProfileRevision` models already have draft, pending, approved, changes-requested, rejected, visibility, and published-revision fields. Member password sessions exist, but their guard rejects admins. Public search selects only approved `PUBLIC` profiles. No admin login or durable review/audit records exist. Current admin policy requires MFA; this proposal uses the explicitly temporary local pilot exception.

## Goals / Non-Goals

**Goals:** Keep admin privilege separate from member access; make each decision atomic and traceable; publish only the reviewed revision to signed-in local test members; preserve guest results and response privacy.

**Non-Goals:** Production admin access, MFA, guest publication, photo upload/moderation, contact exchange, recommendation ranking, and post-decision resubmission or edit workflow.

## Decisions

1. **Provision one admin through a local command with an interactive secret prompt.** Store an Argon2id hash on the existing `User` with `ADMIN` role; never use a hardcoded source password or public signup. The local MVP accepts 5–128 characters. The same command can reset the password only for the same active admin email; it rejects a second admin and refuses to convert an existing member. This retains the user's one-admin pilot experience without leaking a credential through Git, browser bundles, or process arguments. A source-coded password was rejected for that reason.
2. **Use a distinct admin session method and guard.** Extend the existing session model for an admin pilot method, with opaque HttpOnly cookie, server-side expiry/revocation, CSRF/origin checks, per-identifier and IP login limits, and mandatory ADMIN role check on every admin endpoint. Reject member credentials on `/admin/login` and admin credentials on member login. Gate provisioning, login, queue, detail, decisions, and admin session checks by development mode **and** loopback binding/request; fail closed when deployed or remotely reachable. Reusing the permissive member pilot guard was rejected because it would blur privilege boundaries. Keep MFA as a release gate for any future deployed admin mode.
3. **Add a small admin review module inside the NestJS monolith.** `/api/v1/admin` exposes login/session/logout plus a paginated pending queue, all-profile status list, submitted-revision detail, decision history, and a decision action. The server reads the immutable submitted revision; drafts are only visible as statuses in the all-profile list. Admin UI has separate `/admin/login`, `/admin/reviews`, and `/admin/reviews/:profileId` routes with clear queue, review detail, decision confirmation, loading, empty, and error states. Use existing design tokens, shared controls, keyboard focus, and visible status text.
4. **Commit a decision in one database transaction.** Match profile ID, current revision ID, and `PENDING_APPROVAL` state; deny self-review. For approval, mark the exact revision and profile `APPROVED`, set `publishedRevisionId`, set `visibility=REGISTERED_USERS`, and insert a decision/audit row. For request-changes or rejection, set the matching statuses, retain `PRIVATE` visibility, persist the reason, and record the decision/audit row. A stale decision returns conflict without partial writes. This uses the existing profile/revision split; direct writes to a public search table were rejected because they could expose unreviewed data.
5. **Provide a separate authorized member search and summary query for the local pilot.** Reuse the existing search filter/pagination and privacy projection logic, but include `PUBLIC` and `REGISTERED_USERS` approved published revisions for active signed-in local members. Exclude self, pending/private/unapproved/inactive profiles. Never return contact details or full birth date. Use an initials placeholder when no eligible photo exists. Keep `/api/v1/public` unchanged, and keep the dashboard's public preview unchanged; Discover Matches uses the member query. Do not use the same public endpoint with a client-controlled visibility flag. Shortlist support for member-only profiles is outside this change; the existing public-only shortlist rule remains.
6. **Show owner status and feedback without reopening the revision.** My Profile and the dashboard read the owner's decision state; rejected/changes-requested reasons are owner-only. The current immutable revision stays read-only after a decision. A later, separately specified change can define resubmission. This avoids an implicit edit transition during review.

## Risks / Trade-offs

- **[Password-only admin]** → Local-only gate at API and setup command; no deployed access; document MFA release gate.
- **[Accidental guest exposure]** → Keep public query and route unchanged; add guest and direct-URL privacy tests for `REGISTERED_USERS` records.
- **[Concurrent decisions]** → Compare current pending revision in a transaction; return conflict for the losing request; audit only committed outcomes.
- **[No photo on a reviewed local profile]** → Show initials; never copy a sample portrait onto a real profile.
- **[One admin unavailable]** → Local owner can reset the pilot credential through a controlled local command; production recovery remains out of scope.

## Migration Plan

Add a Prisma migration for the admin session method and decision/audit storage with foreign keys and review indexes. Existing users, sessions, public fixtures, and private drafts retain their IDs and visibility. Provision the one admin after migrating the local database; then enable the local-only routes. Update `/api/v1` OpenAPI, the decision log, local setup documentation, and implementation status during application.

For rollback, disable the pilot feature gate first so admin and member-only endpoints fail closed; leave approved pilot profiles out of guest search because they remain `REGISTERED_USERS`. Restore application code and retain review rows as historical evidence. Reversing approved profile statuses or removing migration data requires a reviewed data repair and is not an automatic rollback.
