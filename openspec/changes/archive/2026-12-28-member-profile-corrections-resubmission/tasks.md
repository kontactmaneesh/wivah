# Tasks

## Review gate

- Review the proposal, specifications, and design with the product owner before implementation. This planning review is separate from the five implementation workstreams below.

## Implementation workstreams

- [x] 1. **Backend correction lifecycle and data safety.** Provide an owner-only correction transition from `CHANGES_REQUESTED`; preserve prior revisions and decisions; handle repeated/concurrent requests and owner/session boundaries; save and submit the new revision with stale-version and eligibility checks; keep it private while pending.
- [x] 2. **Member correction and resubmission journey.** Show prior feedback and decision date in My Profile; let the member create and edit a correction draft using the existing editor; review the saved revision and require explicit resubmission confirmation; show the resubmitted profile as read-only while pending.
- [x] 3. **Administrator resubmission review.** Identify resubmissions in the queue; show the prior reviewed revision, decision reason, and current-versus-prior facts; apply approval, another change request, or rejection only to the current pending revision while preserving history and authorization safeguards.
- [x] 4. **Documentation and automated verification.** Keep API/OpenAPI, member journey, admin setup, decision log, and implementation status aligned; pass the focused PostgreSQL integration suite, web UI tests, API and web builds, Prisma validation, strict OpenSpec validation, and whitespace checks.
- [x] 5. **Manual browser and accessibility acceptance.** Walk through the member → admin → member journey in a local browser at desktop and narrow mobile widths. Check the six agreed member/admin states, refresh and read-back, discovery privacy before/after approval, keyboard focus, status announcements, and clipped or unreachable controls; record observed results.

## Workflow follow-up

- After the five workstreams are complete, sync the delta specs and archive this change through the separate OpenSpec workflow.

- [x] Clarify conditional gender details in member corrections and admin revision comparisons.

Deferred at archive — Show the latest submission time in the admin queue and compare it with the member submission time.
