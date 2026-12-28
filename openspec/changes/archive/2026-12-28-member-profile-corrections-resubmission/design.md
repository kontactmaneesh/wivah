# Design

## Context

See [proposal.md](proposal.md) for the product gap. The NestJS profile service currently allows saves and submissions only in `DRAFT`. An admin change request moves the profile to `CHANGES_REQUESTED` and retains a numbered `ProfileRevision` plus `AdminProfileDecision`. The React My Profile page displays the reason but has no correction action. Existing admin review detail reads the current pending revision. The profile and revision tables already support multiple numbered revisions, and the profile has an explicit visibility and published-revision pointer.

## Goals / Non-Goals

**Goals:** Preserve immutable reviewed revisions and decisions, reuse existing save/submit validation, keep correction state server-authoritative, and make the six agreed member/admin states understandable in the existing pages.

**Non-Goals:** A separate admin app or moderation queue, concurrent editing by multiple owners, edits to an approved profile, and new publication rules. Pending edit/withdraw and rejected-profile retry remain unresolved product decisions outside this change.

## Decisions

### 1. Correction starts through an explicit owner-only transition

Add a member endpoint under `/api/v1/profiles/:profileId` to start corrections. In one transaction, require the owner and `CHANGES_REQUESTED` status; copy the latest reviewed revision's profile facts into revision number `N+1` with `DRAFT` status; transition the profile to `DRAFT` with `PRIVATE` visibility and no published revision. The previous reviewed revision and decision stay unchanged. If an editable correction draft already exists, return it so a repeat click cannot erase work. Other states return a state or authorization error. A single atomic transition is preferable to allowing a PATCH against the reviewed revision, which would destroy the admin's decision basis.

### 2. Existing editor, preview, and submit paths serve the correction draft

After creation, the correction revision is the latest draft. The current draft save and submit rules can operate on it. Keep optimistic checks on revision identity and update timestamp at submission; preserve the six required facts and conditional validation. The UI presents prior feedback above the sectioned editor and again on the read-only saved-revision review screen. The review screen identifies unsaved edits and confirms **Resubmit for review** separately. Submission moves only the current draft revision and profile to pending in a transaction. Pending remains private and read-only. A distinct correction endpoint is preferred to silently changing an admin decision into a draft on page load.

### 3. Expose only the history each role needs

Extend owner review-status data with the latest relevant decision and previously submitted revision identifier/summary, scoped to the profile owner. Keep cache headers private and `no-store`. Extend the authenticated admin review response with the current pending revision, the immediately preceding reviewed revision, its change-request decision, and a field comparison. Compare only reviewable profile facts; never include credentials, account contact details in member-facing responses, or fields omitted by existing visibility rules. Retain the existing admin decision endpoint and its stale/self-review checks. Prefer server-supplied revision context to reconstructing history from browser state, which would disappear after refresh and risk displaying outdated feedback.

### 4. Reuse existing pages and shared presentation

My Profile shows: (1) Changes requested and Make corrections, (2) a correction draft in the sectioned editor with prior feedback, (3) saved Review corrections and confirmation, (4) read-only Pending review after resubmission. The existing admin queue marks resubmitted items; its review detail shows (5) current versus previous reviewed facts and prior reason, then (6) existing decision controls and history. Keep the established typography, spacing, focus order, status messages, and mobile layout. Do not create duplicate profile forms or separate admin navigation.

## Risks / Trade-offs

- **Concurrent correction starts or admin decisions** → use a transaction and conditional status update; enforce the existing `(profileId, revisionNumber)` uniqueness and return conflict/retry rather than duplicate revisions.
- **Reviewing a stale saved revision** → compare the confirmed revision ID and update timestamp with the latest draft on the server.
- **Old rejection reason shown as current pending feedback** → label each decision by revision and date; distinguish prior feedback from current status.
- **Private correction becoming searchable** → retain `PRIVATE` visibility and a null publication pointer until approval; test guest and signed-in discovery as well as direct summary access.
- **Full before/after comparison becoming noisy** → show changed fields first with access to unchanged facts and prior reason; use the existing review detail rather than another screen.

## Migration Plan

The current schema appears sufficient: numbered revisions and linked decisions already exist. Implementation SHALL inspect constraints and add a migration only if a concrete gap is found. Existing draft, pending, approved, and rejected rows retain their behavior. Existing `CHANGES_REQUESTED` rows gain an opt-in Make corrections action; loading them alone does not modify data. Rollback can remove the new endpoint and UI while leaving any newly created private correction revisions intact; it must not delete decision history or publish a profile. If a migration becomes necessary, document its forward and rollback effects before applying it.

## Open Questions

None for this change. Rejected-profile retry and pending withdraw/edit require separate product decisions and specifications.
