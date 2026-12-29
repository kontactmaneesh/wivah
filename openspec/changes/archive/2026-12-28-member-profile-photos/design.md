## Context
Use the approved photo operations baseline and privacy matrix. Profile approval and image moderation have independent decisions.

## Goals / Non-Goals
Deliver five private slots per profile, understandable consent and fast cards. Defer AI moderation, additional queue infrastructure and a global hide-all control.

## Decisions
- Preview locally. Submit for review reserves a slot under a profile lock and issues a short-lived private R2 upload URL. Count active uploads, processing, pending and approved photos across revisions. Release failed, expired, rejected and removed slots. At capacity require removal first.
- Confirm ownership and bind the exact uploaded bytes to a private processing copy before decoding. Validate actual format, size and safe pixel bounds. Strip metadata and generate thumbnail and display variants through PostgreSQL jobs. Separate processing and moderation states. Conditional updates prevent late callbacks restoring removed images.
- Authorize every read against current revision, account, viewer and per-image rules. Return short-lived derived URLs only. Recheck access on navigation, avoid shared response caches and invalidate on removal or consent change. Existing links can work until expiry.
- Allow gallery management on the approved revision without editing its text. Keep the existing primary until an approved replacement is selected. Use gallery order for the first permitted fallback. Recompute public eligibility on removal without changing profile approval.
- Reuse current type roles, responsive cards and accessible feedback. Local development uses a private storage adapter with synthetic fixtures. Enable R2 after configuration and smoke checks. Roll back by disabling upload and photo delivery while retaining privacy gates.

### Durable photo jobs

Keep the five-second NestJS poller as a wake-up mechanism. PostgreSQL owns the schedule and work state. Register PhotoJobsService in ProfilesModule and reuse Prisma, PhotoStore and the email outbox's conditional claim and backoff pattern. EmailDelivery remains specific to OTP delivery.

Use one photo_jobs table with a unique job key, kind, optional photo ID, status, attempts, next run time, lease expiry, claim token and safe error category. Index due jobs and expired leases. Migrate existing PROCESSING photos with their attempt counts, enqueue deletion for existing EXPIRED sources and seed one immediately due daily sweep. Stop old pollers before switching to the new worker.

- **Processing.** Commit the UPLOADING to PROCESSING transition and creation of `process:<photoId>` together. Duplicate confirmations reuse the job. Generate both derivatives from the same immutable private copy using stable keys. Commit job completion and READY/PENDING_REVIEW together only for a still-processing photo. Stop obsolete work on removal. Back off between failures and atomically mark job and photo FAILED after three failed attempts.
- **Expiration.** Claim the recurring `expire-uploads` job daily. In one transaction expire only UPLOADING rows at least 24 hours old, enqueue `delete-source:<photoId>` for each and advance the next run. A missed run catches up on restart. Confirmation must also enforce the 24-hour cutoff.
- **Deletion.** Delete only the incomplete source. Treat absence as success and persist completion. Retry individual storage failures with capped backoff independently of processing and the next sweep. Log outcomes and safe error categories without image data or signed URLs.

Claim each due job or expired lease with a conditional Prisma updateMany matching the observed state and claim token. Only the worker that updates one row proceeds. Assign a fresh token and bounded lease using database time. Commit before Sharp or storage I/O. Require the current token and valid lease for every result transaction, rolling back on a lost claim. Poll on startup and reclaim abandoned leases. Count processing failures separately from claims so a restart cannot exhaust retries.

## Risks / Trade-offs
Storage writes can repeat after a crash. Stable derivative keys and immutable inputs make replay safe. A stale worker cannot publish a result or reverse removal.

Concurrent uploads can exceed quota without atomic reservations. Expiring abandoned reservations and retrying object deletion limit wasted space. Enabling public eligibility can hide existing profiles, so check fixture and member eligibility before rollout.

## Open Questions
Revisit hiding all photos from signed-in members while remaining searchable later. Follow current section permissions for MVP.
