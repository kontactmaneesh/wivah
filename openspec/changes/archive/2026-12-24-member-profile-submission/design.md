# Design

## Context

See [proposal.md](proposal.md) for motivation and the three delta specs for behavior. The current NestJS owner endpoint returns only `DRAFT` profiles to password-pilot accounts and loads only `DRAFT` revisions. The React form saves draft fields, and the dashboard reads that same owner response. Prisma already defines `PENDING_APPROVAL` on profiles and revisions plus `submittedAt` on revisions. Public search requires approval, publication, and visibility checks.

## Goals / Non-Goals

**Goals:**
- Maintain one authoritative saved revision through preview, confirmation, submission, and pending read-back.
- Prevent concurrent saves, duplicate submissions, or stale review screens from changing the submitted snapshot.
- Keep owner-only pending data and public projections separate.

**Non-Goals:**
- Admin review, publishing, photo moderation, member contact exchange, or automatic approval.
- A second editable revision or withdrawal while the first revision is pending.

## Decisions

### Use the existing profile and revision state model

Submission changes the owned `Profile` and its current `ProfileRevision` from `DRAFT` to `PENDING_APPROVAL`, sets `submittedAt`, and leaves `visibility=PRIVATE` and `publishedRevisionId=null`. No schema migration is needed. Creating a new revision solely on submission would duplicate the same content and complicate owner read-back; the submitted draft revision is the review snapshot instead.

### Review the saved server snapshot and require a version match

The profile page offers Save draft and Review & submit separately. A review route or panel loads the owner's saved revision through the existing private API; it never treats local unsaved form state as submitted content. The editor warns or blocks review while dirty. Confirmation sends `profileId`, saved `revisionId`, and an `updatedAt` version token. The API rejects a stale token with a conflict so the member refreshes and reviews the latest saved content. This is safer than implicitly saving changes during confirmation. The review screen uses the existing type, color, spacing, and accessible control patterns.

### Submit through an authenticated owner-only API transaction

Add a `POST /api/v1/profiles/:profileId/submit` route guarded by the existing session, password-pilot allowance, origin/CSRF checks, and profile ownership rules. Reuse the profile field validators for required fields, conditional descriptions, and 18+ DOB; optional fields and photos are not a gate. In one database transaction, check the current profile/revision states and version, then conditionally update both statuses and `submittedAt`. Make the draft-save path participate in the same state/version concurrency rule, so a racing save cannot mutate a submitted revision. Return an owner-only pending profile payload on success. Use validation errors for incomplete data and a conflict for a stale or already-submitted revision; do not leak another user's profile details. Document request and responses in OpenAPI.

### Extend owner reads without broadening public reads

Revise `GET /api/v1/profiles/me` to return the pilot account's own `DRAFT` or `PENDING_APPROVAL` profile with the corresponding latest draft or pending revision and submission time. Keep the response private and uncached. The dashboard and My Profile use these explicit statuses: an incomplete draft prompts completion, a complete draft prompts review, and a pending profile shows a read-only view and pending status. Keep the public search projection and eligibility logic unchanged. Reusing the public summary API for pending content would expose private data or fail to show the owner their submission.

## Risks / Trade-offs

- **Race between save and submit** → Use transactional state/version checks for both writes and test concurrent or stale requests.
- **Pending profile disappears in the pilot** → Change the owner query and test read-back after refresh and re-login.
- **Submission mistaken for publication** → Keep `PRIVATE` visibility and null `publishedRevisionId`; verify the profile is absent from guest and member discovery.
- **Unverified local test contact** → Limit this stage to the existing local pilot boundary; real-user eligibility and contact verification remain a later policy decision.

## Migration Plan

1. Confirm the deployed schema contains the pending enums and `submittedAt`; no migration is expected.
2. Deploy the API owner read and submit behavior with updated OpenAPI, then deploy the member UI. Existing drafts remain drafts, and old clients can still read and save them.
3. Roll back the UI first if necessary. If the API must be rolled back after submissions exist, preserve pending rows and their data; do not reset their status or clear timestamps. Restore an API version that can read pending owner profiles before re-enabling the member flow. A database rollback is unnecessary because the schema does not change.

## Open Questions

- Before a real-user rollout, decide whether unverified contacts may submit for review and how contact verification gates later publication.
- Define admin MFA, review decisions, member feedback, and any pending withdrawal/edit flow in later changes.
