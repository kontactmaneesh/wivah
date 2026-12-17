# Implementation checklist

## 1. Review and contract

- [ ] 1.1 Resolve the open decisions in [design.md](design.md), including the OTP account transition, access with unverified contacts, recovery, and password and throttling policy. Verify the approved answers are recorded in the decision log and reflected in the affected scenarios before starting implementation.
- [ ] 1.2 Finalize the register, login, and session API contracts and review their payloads, cookie behavior, and generic errors against the capability spec. Update the API design and OpenAPI contract for the approved flow.

## 2. Account storage and migration

- [ ] 2.1 Add normalized identifier and password storage for the agreed data model while preserving account IDs and verification state. Verify on a representative migrated database with email-only, mobile-only, duplicate, and existing OTP records, and document how to detect collisions and roll back safely.

## 3. API and sessions

- [ ] 3.1 Implement registration with server-side validation, adaptive password storage, and atomic account, profile draft, and session creation. Add API tests for both identifier types, invalid or underage inputs, concurrent duplicates, and rollback of a failed transaction.
- [ ] 3.2 Implement password login, session eligibility and lifecycle, and server-side throttling. Add API tests for bad credentials, restricted accounts, rate limits, idle and absolute expiry, logout, CSRF, and contact access policy.
- [ ] 3.3 Implement the approved existing OTP account transition. Test ownership proof before enrollment, stable account and profile IDs, and blocked attempts outside that path. Document the cutover and supported rollback in the authentication docs.

## 4. Signup and login screens

- [ ] 4.1 Build the email-or-mobile signup and login screens with a neutral login prompt and the existing signup profile fields. Verify keyboard-friendly inputs, validation and failure messages, and the approved recovery link or support guidance in the browser.
- [ ] 4.2 Connect successful signup and login to the dashboard and private profile editor. Verify both identifier paths in Chrome, confirm the display name survives refresh, and confirm **My Profile** shows the saved basics with guest visibility still restricted.

## 5. Integration check

- [ ] 5.1 Run the workspace build and end-to-end acceptance scenarios for both signup channels and an existing OTP member. Record results and remaining release work in the implementation status document.

## Workflow follow-up

- Archive the change after implementation and review. Validate the resulting capability spec.
