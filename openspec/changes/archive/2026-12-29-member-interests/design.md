## Context

Discovery and private shortlisting already exist. Reuse the authenticated member shell, privacy projections and approved photo delivery. Shortlisting remains independent.

## Goals / Non-Goals

Members recognize each participant and see an accurate status on return. Guardian actions, messaging, contact disclosure, external notifications and document verification remain separate decisions.

## Decisions

![Arjun sends, Priya responds, Arjun sees acceptance](flow.png)

1. Discover or Shortlisted → full profile → Express interest. Confirm Priya’s name and ID alongside Arjun’s recipient-specific summary. Compute the preview server-side for the authenticated owner using the intended recipient’s permissions. Show initials for private photos. Cancel restores focus. Send opens Sent with Pending and Withdraw.
2. Priya opens Interests → Received (1). Show Arjun’s permitted summary, ID, date, View profile, Accept and Decline. His detail also offers Respond to interest. Recheck both profiles before accepting.
3. Both see Interest accepted and View profile. Phone and email stay private. Preserve existing navigation including Dashboard and My Profile. The mockup illustrates placement. Reuse the responsive shell, burgundy actions, cream surfaces and accessible focus rules. Provide empty, loading, retry, unavailable and announced outcome states. Refresh lists and counts after mutations and on return.

Use a random unique WV-XXXXXX display code with collision retries, independent of internal identifiers. Keep authorization on profile identities. Approved denotes moderation only.

Implement [API §9](../../../docs/04-api/ADD.md) under /api/v1 with account sessions, CSRF on writes, validated IDs and a maximum of three new interests per sender in any rolling 24-hour period. Enforce the limit server-side across devices and return a retry time when limited. Map Decline to reject and Withdraw to withdraw. Add an owner-only targeted preview and viewer-relative action state to member detail. Return only permitted summaries, never contact fields. Load received and sent pages newest first using timestamp and ID. Count pending received separately from page size.

Store sender and recipient profile references, timestamps and status. Use restrictive profile foreign keys so an interest history row cannot be silently removed while its profile exists. Serialize by ordered pair of profile IDs in a transaction, checking current eligibility and latest history under lock. Enforce a PostgreSQL partial unique index over the canonical unordered pair, for example LEAST(senderProfileId, recipientProfileId), GREATEST(...), where status is PENDING or ACCEPTED. Prisma cannot represent this partial expression index, so keep it in reviewed SQL migration and document it beside the Prisma model. Conditionally update only PENDING for the authorized actor. On conflict refresh from server. REJECTED reserves restart for the declining party. On transition to WITHDRAWN, record withdrawnAt once using database time. Preserve previous rows.

Add a nullable unique profileCode column first. Backfill every existing profile with a cryptographically random six-character uppercase alphanumeric suffix and retry collisions inside a migration loop. Then set NOT NULL and retain a unique constraint for new writes. Never derive codes from profile UUIDs or personal details.

Add indexes for recipient/status/createdAt and sender/createdAt list reads, sender/recipient/status/createdAt for pair history and cooldown lookups, and sender/createdAt for rolling 24-hour limit checks. The active unordered-pair partial unique index handles reverse-direction duplicate races. Keep timestamps in UTC and use deterministic createdAt plus id ordering.

### Withdrawal cooling period

Under the pair lock, look up the latest withdrawal in the proposed send direction across all history. Reject a new send while server time is earlier than withdrawnAt + 72 elapsed hours. Return 409 with a distinct cooling-period code and resendAvailableAt in UTC to the eligible sender. Repeated withdrawal attempts leave the original deadline intact. At equality, ordinary eligibility, decline, duplicate and rate rules still apply.

During the wait, the Sent list and permitted recipient profile detail APIs return resendAvailableAt in UTC only to the original sender. Compute it from the stored withdrawal time on every read so a new device can show the deadline before any resend attempt.

In Sent and on the permitted profile, replace the send action with “You can send interest again on 1 Jan 2027 at 4:00 PM IST” using the actual deadline in the viewer’s local time zone. Refresh at expiry and on return. If the recipient sends first, prioritize Respond to interest. The original sender may accept or decline immediately. Other pairs are unaffected.

## Risks / Trade-offs

Recheck visibility on every read and photo authorization. Use private no-store responses and clear member data on logout. A stable ID can link appearances across screens, so expose it only on permitted signed-in views.

## Migration Plan

In one additive Prisma migration, add profileCode as nullable, backfill all rows, then add its unique constraint and NOT NULL. Create interest enums/table, foreign keys, supporting indexes and the raw partial unique index. Migration is transactional. Deploy compatible API before web controls. Roll back UI and stop new writes before any schema rollback. Prefer forward fixes. If rollback is required, retain interest history and profile codes in the database and remove only indexes/API surfaces after confirming no active code depends on them. Do not drop user data as part of rollback.

## Open Questions

Before real-member rollout resolve block visibility, pending request handling, impersonation review and sending limits. The phone decision remains open under the decision log. Treat the mockup bell as illustrative until notifications ship.
