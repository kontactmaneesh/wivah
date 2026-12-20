# Design

## Context

See [proposal.md](proposal.md) and the [member-shortlists specification](specs/member-shortlists/spec.md). Member discovery currently uses public search and summary endpoints, while the signed-in shell has Dashboard, Discover Matches, and My Profile. There is no shortlist model or endpoint. Local password-pilot users have private drafts and currently cannot use member interactions; this change deliberately enables the private save action for fictional local accounts. The public projection and eligibility predicate remain authoritative for candidate details.

## Goals / Non-Goals

**Goals:** Persist a member's saved profile IDs, render current eligible public facts on demand, and keep save controls synchronized across member routes without exposing shortlist state to guests or other accounts.

**Non-Goals:** Interest requests, contact exchange, messaging, notifications, member-only profile fields, automatic recommendations, candidate-side visibility of saves, or production eligibility policy for unverified contacts.

## Decisions

### 1. Store only the association

Add a Prisma `Shortlist` model with `userId`, `profileId`, and `createdAt`, foreign keys to `User` and `Profile`, and a unique `(userId, profileId)` constraint. Index by `(userId, createdAt)` for the list. Delete the association when its owning account or target profile is deleted; keep it when a profile merely becomes ineligible so the owner can remove a generic unavailable entry. Store no copied names, photos, contact details, or profile revisions. This avoids stale private snapshots. Alternative: browser storage is device-specific and cannot enforce account isolation.

### 2. Use a dedicated authenticated API module

Add a cohesive NestJS shortlist controller/service under `/api/v1/shortlists`. `POST /shortlists` accepts a target profile ID and idempotently creates the pair; `DELETE /shortlists/:profileId` idempotently removes the current account's pair; `GET /shortlists` returns a bounded, newest-first page with current permitted public summary or a generic unavailable marker. Add a bounded `GET /shortlists/status?profileIds=...` lookup for the visible cards and current summary, returning only IDs saved by the caller; this avoids downloading every saved profile merely to color a heart. Use existing cookie session and CSRF protection for writes, validate UUIDs and limits, and authorize from the session's account ID rather than a client-supplied owner ID. Mark only these controller operations with the existing `@AllowPasswordPilot()` metadata so `SessionAuthGuard` permits fictional local password-pilot sessions under its current loopback restrictions; do not relax the guard globally. Reuse the existing public-eligibility/projection service for save and list checks. A repeated save succeeds without a duplicate; a repeated delete leaves the entry absent. Alternative: extending the anonymous public search response with viewer state would mix authentication into a public contract and complicate caching.

### 3. Recheck eligibility at every display boundary

Saving requires a target other than the member's own profile and currently eligible under the same rules as public summary. For list reads, resolve eligible summaries at request time and return a generic unavailable entry for an existing saved ID that is no longer eligible. Do not return its old name, image, status, or explanation. A direct summary URL continues to use the existing not-found behavior. Do not infer that a development AI portrait is an approved member photo; production approved-photo eligibility remains a separate prerequisite. Alternative: preserving a cached card would leak details after a privacy change.

### 4. Integrate with the member shell and shared cards

Add Shortlisted as the fourth signed-in navigation destination. Keep guest cards and summaries unchanged. Pass optional saved state and Save/Remove callbacks into the shared card used by dashboard preview and discovery, and into the member summary presentation, with a visible label alongside the heart and an accessible name tied to the candidate. The Shortlisted page reuses public cards and the member summary route; that route accepts a validated shortlist return destination. Refresh saved state after mutations and when a member page is entered. Preserve AI sample labels and neutral initials fallbacks on every card and summary. Display loading, empty, failed, and unavailable states without optimistic success claims; announce outcomes through existing feedback components. The result-count/filter-toolbar proposal, if later approved, can remain independent of this change.

## Risks / Trade-offs

- A profile can change visibility between the save check and insertion → recheck eligibility within the service transaction and always enforce current eligibility on subsequent reads; never return stale profile data.
- A shortlist may include an unavailable record → keep a generic removable placeholder so the member can clean up without revealing why the profile vanished.
- Card and summary saved state can drift after a write → update shared member state only after API success and refresh on route entry.
- An unverified local pilot account can save profiles → limit this exception to the existing fictional local pilot decision and resolve real-user eligibility before deployment beyond that pilot.
- This adds a fourth navigation item to a previously approved three-item member shell → update the current member decision and affected documentation during implementation after approval.

## Migration Plan

Create and review a Prisma migration for `shortlists` before enabling the UI. Apply it to local PostgreSQL, then deploy the API before the web app so controls never call absent routes. Existing public search and summary contracts remain compatible. For rollback, disable the new UI and API routes first, then remove the table in a separate reviewed migration only if data loss is explicitly accepted; retaining an unused table is the safer immediate rollback. Do not alter existing account, profile, or public search records.
