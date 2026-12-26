# Tasks

## 1. Owner API and state transition

- [x] 1.1 Extend the private owner profile response to include the latest pending revision and submission time for pilot accounts; verify a signed-in owner still sees its saved facts after refresh while another account cannot read them.
- [x] 1.2 Add server-side submission validation for required and conditional profile fields and adult eligibility; verify incomplete and underage drafts stay editable and private with actionable validation responses.
- [x] 1.3 Add the authenticated `POST /api/v1/profiles/:profileId/submit` transition with CSRF, ownership, revision-version, state, and atomic concurrency checks; verify success, duplicate/stale requests, and racing saves leave exactly one immutable pending revision.
- [x] 1.4 Update the OpenAPI contract for owner read and submit request/response/error shapes; verify generated or served API documentation matches the implemented route and existing API tests pass.

## 2. Member review and pending UI

- [x] 2.1 Add a Review & submit entry point for a complete saved draft and a read-only preview of that saved revision; verify dirty local edits cannot be submitted silently and cancelling leaves the draft unchanged.
- [x] 2.2 Connect confirmation to the submit API and show validation, stale-review, and service errors without losing the saved draft; verify a successful confirmation leads to a read-only Pending review view with submission time.
- [x] 2.3 Update Dashboard and My Profile status-specific actions and accessible feedback using existing design tokens and typography; verify incomplete, complete, and pending states at desktop and mobile widths, including keyboard flow.
- [x] 2.4 Update `docs/IMPLEMENTATION_STATUS.md` and relevant local journey documentation with the delivered member submission behavior and explicit admin/publication deferrals; verify the recorded behavior matches the UI and API.

## 3. Integrated privacy and journey verification

- [x] 3.1 Run the signed-in journey from saved draft through review, submit, refresh, and sign-in read-back against PostgreSQL; verify the same facts persist and pending edits are rejected.
- [x] 3.2 Verify pending profiles and their private fields remain absent from guest and member discovery and that the existing public summaries still work; run the relevant API and web builds/tests and confirm no unrelated routes regress.

## Workflow follow-up

- Review this planning package before starting `openspec-apply-change`.
- After implementation and verification, sync the deltas and archive according to the project's OpenSpec workflow.
