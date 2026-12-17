# Implementation checklist

## 1. Review and contract

- [x] 1.1 Review the [approved password and rate limit rules](design.md#approved-password-and-rate-limit-rules) and record the approved settings in the decision log. Add acceptance scenarios for password length and blocklist rejection, identifier and IP limits, and retries after the limit clears.
- [x] 1.2 Finalize the register, login, and session API contracts and review their payloads, cookie behavior, and generic errors against the capability spec. Update the API design and OpenAPI contract for the approved flow.

## 2. Account storage and migration

- [x] 2.1 Add normalized identifier and password storage for the agreed data model while preserving account IDs and verification state. Verify on a representative migrated database with email-only, mobile-only, duplicate, and existing OTP records, and document how to detect collisions and roll back safely.

## 3. API and sessions

- [x] 3.1 Implement registration with server-side validation, adaptive password storage, and atomic account, profile draft, and session creation. Add API tests for both identifier types, invalid or underage inputs, concurrent duplicates, and rollback of a failed transaction.
- [x] 3.2 Implement password login, session eligibility and lifecycle, and server-side throttling. Add API tests for bad credentials, restricted accounts, rate limits, idle and absolute expiry, logout, CSRF, and the approved private draft access boundary.
- [x] 3.3 Test that password signup with an existing OTP test identifier leaves its account, draft, and verification state intact.

## 4. Signup and login screens

- [x] 4.1 Build the email-or-mobile signup and login screens with a neutral login prompt and the existing signup profile fields. Verify keyboard-friendly inputs, validation and failure messages in the browser.
- [x] 4.2 Connect successful signup and login to the dashboard and private profile editor. Verify both identifier paths in Chrome, confirm the display name survives refresh, and confirm **My Profile** shows the saved basics with guest visibility still restricted.

## 5. Integration check

- [x] 5.1 Run the workspace build and end-to-end acceptance scenarios with fresh local test accounts for both signup channels. Confirm the saved drafts and display names survive reload, then record results and remaining release work in the implementation status document.

## Workflow follow-up

- Implementation commit `3d804b1` is on `chore/openspec-pilot`. Review the change before merging it into `dev`.
- Archive the change after implementation and review. Validate the resulting capability spec.
