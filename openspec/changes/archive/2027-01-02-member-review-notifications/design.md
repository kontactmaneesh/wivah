# Design

## Context

AdminService commits AdminProfileDecision with publication state. ProfileDraftsService submits a saved revision under concurrency checks. ProfileManagementPage initially selects the primary profile and ProfileDraftForm already renders the decision. The API design lists two inbox routes and calls for durable retry. Prisma currently lacks a notification model.

## Goals / Non-Goals

**Goals**

Give the owner one persistent record per event and a safe way to resume the current workflow. Support 500 initial profiles, ten concurrent members and a path to 10,000 profiles within the modular monolith.

**Non-Goals**

Exclude initial submission notices, new correction rights, external channels, live sockets, preferences, historical imports, new infrastructure and future producers.

## Decisions

### Use committed records for recovery

Use the existing durable decision and submission records as the source of pending work for these events. Writing an inbox row inside the review transaction would couple its failure to publication. Fire-and-forget delivery alone could lose notices on restart.

- After commit in admin.service.ts, use the decision ID and map APPROVED, CHANGES_REQUESTED and REJECTED to typed events. Resolve Profile.createdByUserId, never the admin actor.
- After commit in profile-drafts.service.ts, use the submitted revision ID only when its preceding revision on that profile received CHANGES_REQUESTED. Match revisionNumber minus one and persisted submittedAt even if a later review already completed. Exclude initial drafts and saves.
- Attempt immediate projection. Catch and record failures with aggregate metrics or redacted logs. On authenticated inbox refresh, reconcile missing events for that recipient in bounded batches using indexed source lookups and an anti-join to delivered keys. Repeat on subsequent reads until caught up. Return a catch-up indicator while work remains. Allow existing rows to load if recovery fails. Test restart between commit and delivery. Document this pull-based equivalent to the [outbox guidance](../../../docs/04-api/ADD.md) in the implementation contract.
- Use a NestJS NotificationsModule with a shared writer accepting recipient, registered type, stable source key, occurrence time and typed target reference. Each producer owns eligibility. A type registry supplies safe copy, destination and authorization rules. Fail closed for unknown types. Future interest, guardian and contact-change adapters must apply their own current access checks. Contact changes require separate durable events and bilateral consent checks as specified in the [backlog](../contact-change-notifications/design.md).

### Persist minimal history

Add Prisma Notification with UUID id, recipient User FK, type, source key, target kind and internal reference, revision reference where applicable, occurredAt, createdAt and nullable readAt. Unique (recipient, type, source key) with insert-on-conflict do nothing preserves read state on retries. Index recipient plus occurredAt and id descending and add an equivalent partial unread index. Use stable event time for ordering and insertion time for delivery diagnostics. No free-form payload, arbitrary URL, reviewer identity, reason, contact data or profile snapshot. Keep history through status changes, reads and sign-out. No auto-purge or manual deletion in this slice.

### REST contract under /api/v1

| Method and route | Behavior |
| --- | --- |
| GET /notifications | filter=all or unread, limit 20 by default, maximum 50, opaque keyset cursor on occurredAt and id. Return data with id, type, safe title and summary, occurredAt, readAt and action label. Include meta.unreadCount across pages, nextCursor and catch-up status. |
| GET /notifications/:notificationId/target | Resolve a recipient-owned notice to an allowlisted destination after current owner checks. Return only profile ID, section and whether superseded. |
| POST /notifications/:notificationId/read | Set readAt once for the session recipient and item. Return current unread count. |
| POST /notifications/read-all | One recipient-scoped update of unread rows visible at statement start. Return updated count and unread total. |

Use member session guards, private no-store responses and existing CSRF protection on writes. Derive the recipient exclusively from the session. Reject invalid filters, cursor or IDs with 400, missing session with 401, invalid CSRF with 403 and absent or foreign IDs with the same 404. No recipient input. Scope every page and count independently of cursor contents. Use a consistent snapshot for list and count. Refresh from page one after mutations or recovery to include late events.

### Follow the reviewed screens

- In MemberLayout place the bell before the account menu. Show a total badge capped visually at 99+ with the exact accessible count. Desktop opens the newest five, including read items, with View all notifications. Keep per-item Mark as read and Mark all as read reachable alongside navigation. Close on Escape or outside click, restore keyboard focus and dismiss on navigation.
- Add Notifications between Interests and My Profile and route /member/notifications. All defaults to newest first. Unread uses the same rows with a server filter. Provide Load more, distinct empty messages, loading and retry. Show local times, a dot plus accessible unread text and pale rose background. Use the reference's burgundy actions, warm surfaces, shared icons, typography, focus styles and spacing from styles.css. Mobile opens the full inbox directly and stacks actions. Follow [accessible presentation](../../specs/accessible-ui-presentation/spec.md).
- Refresh on authenticated entry, tab return, bell/inbox open, successful resubmission and read actions. Deduplicate overlapping requests and discard stale responses on account change. Clear state on logout. No recurring polling. Newly committed events appear on next refresh.
- Resolve target from notice ID, then navigate to /member/profiles with the opaque notice ID as context. Resolve again on direct entry and select the exact owned profile from fresh owner data before rendering. Withhold the default selection until resolved. Protect unsaved edits with save/discard/cancel before leaving. Focus the feedback section for changes, decision for rejection, visibility for approval and pending status for resubmission. Show Back to notifications.
- Compare current revision and state with the source. Label older events as historical and focus current status if superseded. Never replay a decision or expose an obsolete correction action. Missing access shows a generic unavailable message. Mark read after authorized destination loads. A failed read update leaves feedback usable and offers retry. Explicit read actions stay in the inbox and preserve keyboard focus when a row leaves Unread.

## Risks / Trade-offs

Read-time recovery delays delivery for absent owners. Measure query plans on long histories before considering a separate worker. Retention increases rows over time, so keep payloads small and paginate. The mockups use illustrative copy. The server controls status and completion, including the existing required-field fraction.

### Migration, compatibility and rollback

Apply an additive table and indexes locally after approval. Persist one activation boundary in PostgreSQL for source timestamps and use it in both projection paths. Set it when enabling capture with review writes quiesced so no transaction straddles activation. Verify on populated and empty fixtures. Release API before UI. Older clients can ignore the new endpoints. Roll back UI then API while retaining the table, read timestamps and boundary. Reconcile intervening source events on re-enable. Defer destructive removal to a separately approved retention decision.
