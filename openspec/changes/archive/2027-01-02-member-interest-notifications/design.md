# Design

## Context

InterestsService persists a new interest on send and updates the pending row with status and respondedAt on response. InterestsPage already reads tab=sent or defaults to received. The notifications module currently requires a profile revision and recovers only review events. The [approved interest policy](../../../docs/DECISION_LOG.md) governs visibility, consent and resend eligibility.

## Goals / Non-Goals

**Goals:** Preserve the existing inbox experience, keep committed interest actions reliable and offer a keyboard-accessible path to the exact current entry within the modular monolith.

**Non-Goals:** External delivery, polling, queues, paid services, new permissions, new contact disclosure, preference screens and other notification producers.

## Decisions

### Reuse durable events

After a successful send transaction, pass the committed interest ID to the shared writer. After a winning acceptance, do likewise for acceptance. Derive the receiving profile owner for INTEREST_RECEIVED and the sending owner for INTEREST_ACCEPTED from persisted relations. Use createdAt and accepted respondedAt respectively. Apply the same activation and visibility rules to immediate and recovered events. Skip unavailable or closed requests before inserting a received notice. Accepted rows remain evidence of both events. A resend has a new ID.

Keep the unique recipient/type/sourceKey constraint with interest UUID as sourceKey. Insert on conflict do nothing. Catch delivery errors after commit with redacted diagnostics. On authenticated list reads, extend the existing recipient-scoped missing-event query with indexed sent and received sources, one shared batch budget of 50 plus one lookahead and the existing catch-up indicator. Serve available history during failure. Recovery resumes on refresh, including after restart. Index participant and event time where query plans need it. This avoids a worker at the cost of delayed recovery for absent users.

### Preserve the existing inbox

Add two enum values, a nullable interest reference and optional revision reference. Keep profileId as the recipient's own profile. Enforce mutually exclusive target shapes with a database check. Allow a deleted interest to clear its reference via SET NULL while keeping generic history and failing closed on resolution. Store an independent singleton activation time for interests. Preserve the review boundary. Use fixed titles, action “View interest”, and generic summaries. Return only existing safe list fields.

### Authorize twice

Extend GET /api/v1/notifications/{notificationId}/target with an allowlisted interest variant carrying interestId and tab. Keep existing profile responses compatible. Resolve by session recipient and notice ID, then require active ownership of the correct participant, current mutual visibility and a permitted state. Return the same generic 404 for foreign and unavailable targets. Keep the existing member guard, private no-store and CSRF writes.

Navigate to /member/interests?tab=received&notice=<opaque-id> or its sent equivalent. Resolve again on direct entry and use the server tab. Reuse the authorized list projection for an exact row lookup if outside loaded results. Recheck status on fetch and every action. Focus the current row before marking read. Abort stale loads on account change. Offer Back to notifications and retry on transient failures. Keep contact reveal behind its existing separate consent checks.

## Risks / Trade-offs

- Withdrawal can race delivery. Check eligibility at projection and again at navigation. Retain generic notices already inserted and never substitute a resend.
- Older clients may assume every target is a profile. Release compatible readers before enabling delivery. Use a single local activation boundary with writes paused briefly during activation.
- The new migration was applied to clean local `wivah_dev_v2`; the original `wivah_dev` and its known checksum warning were left untouched. A populated disposable PostgreSQL run verified existing review targets and read times survive the additive migration. Roll back behavior by disabling interest projection and recovery together while retaining compatible readers, schema and history. Re-enable with the original boundary to recover gaps.
