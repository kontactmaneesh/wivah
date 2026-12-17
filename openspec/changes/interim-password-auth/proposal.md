# Interim password signup and login

**Status:** Implemented, verified locally, and pushed to `chore/openspec-pilot` for branch review.

## Why

Wivah has approved an interim signup and login flow that uses an email address or mobile number and a password. The `dev` branch still uses email OTP. This pilot defines and verifies the password flow before merging it into `dev`.

## What Changes

- Start signup with one identifier. Collect a password, profile display name, gender, and date of birth. Save a private profile draft and open the dashboard with the saved display name.
- Sign members in with a normalized identifier and password. Store contact verification separately from account access and keep newly supplied contacts unverified.
- Run the pilot locally with fictitious email or mobile identifiers and save successful signups in the local PostgreSQL database. Keep existing OTP test accounts and their drafts intact. Use fresh test identifiers for password signup.
- Give pilot members access to the dashboard and their own private draft. Defer publishing, member interactions, and password recovery.
- Keep email and SMS delivery and future contact verification in a later proposal. Adding a secondary contact and admin authentication remain separate work.

## Capabilities

### New Capabilities

- `member-authentication`: member signup, password login, session and contact verification boundaries, and continuity for existing accounts.

### Modified Capabilities

This is Wivah's first OpenSpec capability.

## Impact

- React signup, login, dashboard, and profile editor integration.
- NestJS auth and session handling. Finalize `/auth/register`, `/auth/login`, logout, and the affected operations in the API contract before implementation.
- Prisma account migration. Preserve account IDs, profile drafts, roles, and previously verified email state. Review the local migration and rollback before writing it. Plan OTP account enrollment and production cutover separately if real OTP accounts need to transition.

## Before public rollout

Review account recovery, access with unverified contacts, and any existing OTP account transition before a public rollout.

Sources: [decision log](../../../docs/DECISION_LOG.md), [authentication decisions](../../../docs/07-authentication/Authentication_Decisions_v1.0.md), [session specification](../../../docs/07-authentication/Authentication_Session_Specification_v1.0.md), and [implementation status](../../../docs/IMPLEMENTATION_STATUS.md).
