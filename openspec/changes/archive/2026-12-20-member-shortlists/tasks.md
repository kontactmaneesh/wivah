# Tasks

## 1. Product approval

- [x] 1.1 Review the proposal, spec, design, and shortlist mockup with the product owner; confirm private saving for signed-in fictional pilot accounts with incomplete drafts, then record the approved change to the read-only pilot in `docs/DECISION_LOG.md` and affected PRD text. Verify the decision record distinguishes shortlist from interest and keeps real-user eligibility open.

## 2. Persistence and API

- [x] 2.1 Add the shortlist relation and a reviewed Prisma migration with a unique member/profile pair and owner list index. Verify schema validation and apply the migration to local PostgreSQL; confirm duplicate rows cannot be stored.
- [x] 2.2 Implement authenticated add and remove operations with validated target IDs, ownership, CSRF protection, idempotency, own-profile rejection, and public eligibility checks. Apply `@AllowPasswordPilot()` only to the shortlist operations and keep the existing loopback guard restrictions. Verify successful save/remove, duplicate save, invalid or private target, expired session, pilot access on loopback, pilot denial outside its allowed environment, and cross-account isolation with meaningful API checks.
- [x] 2.3 Implement a bounded owned shortlist list and saved-ID lookup for visible cards. Reuse the current public projection for eligible items and return generic unavailable entries otherwise. Verify empty/list/pagination, a newly private or inactive target, and no protected fields in either response.
- [x] 2.4 Update the versioned OpenAPI contract and `docs/04-api/ADD.md` for the new endpoints and response states. Verify the documented request/response examples match the implementation and build the API workspace.

## 3. Member experience

- [x] 3.1 Add Shortlisted to the shared signed-in shell and mount the route, preserving current navigation and guest routes. Verify active navigation, direct URL, mobile menu, signed-out redirect, and keyboard access.
- [x] 3.2 Add Save/Saved controls to dashboard preview cards, member discovery cards, and member public summaries, with shared state read from the API and synchronized after writes. Verify the same profile's state across all three surfaces, refresh, and sign-in; confirm guest pages expose no saved state.
- [x] 3.3 Build the Shortlisted page with current public cards, View summary, remove, count, empty and retryable error states, and generic unavailable items. Preserve AI sample labels and initials fallback. Verify return navigation, successful removal, failed-write feedback, image labeling, and 320/390 px layouts using the approved UI design roles.
- [x] 3.4 Update member journey guidance and `docs/IMPLEMENTATION_STATUS.md` with the actual delivered scope and local verification. Verify the document still identifies interest, contact exchange, recommendations, and production account eligibility as separate work.

## 4. Integration review

- [x] 4.1 Exercise signed-in search → save → summary → Shortlisted → revisit → remove → sign out using two fictional accounts; confirm each sees only its own saves and the local test records are cleaned up. Review API/web builds, migration status, and `git diff --check`.
- [x] 4.2 Compare the delivered behavior with all scenarios in the member-shortlists spec, including privacy changes, session expiry, service failure, and accessible feedback. Record any limits or follow-up decisions in the implementation status before marking this task complete.

## Workflow follow-up

- After implementation review, run OpenSpec Verify, sync the approved capability spec, and archive the change when complete.
