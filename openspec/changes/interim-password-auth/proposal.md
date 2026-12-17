# Interim password signup and login

**Status:** Draft for review.

## Why

Wivah has approved an interim signup and login flow that uses an email address or mobile number and a password. The shipped app still uses email OTP. This pilot defines the change and its acceptance scenarios before implementation.

## What Changes

- Start signup with one identifier. Collect a password, profile display name, gender, and date of birth. Save a private profile draft and open the dashboard with the saved display name.
- Sign members in with a normalized identifier and password. Store contact verification separately from account access and keep newly supplied contacts unverified.
- **BREAKING for existing OTP clients:** ordinary member signup and login will switch to password authentication. Agree on how members with existing OTP accounts will enroll a password before switching them over.
- Keep email and SMS delivery and future contact verification in a later proposal. Adding a secondary contact and admin authentication remain separate work.

## Capabilities

### New Capabilities

- `member-authentication`: member signup, password login, session and contact verification boundaries, and continuity for existing accounts.

### Modified Capabilities

This is Wivah's first OpenSpec capability.

## Impact

- React signup, login, dashboard, and profile editor integration.
- NestJS auth and session handling. Finalize `/auth/register`, `/auth/login`, logout, and the affected operations in the API contract before implementation.
- Prisma account migration. Preserve account IDs, profile drafts, roles, and previously verified email state. Review the cutover and rollback before writing the migration.

## Decisions to review

1. How will an existing OTP member confirm ownership and set a first password? Agree on when the old sign-in route can be retired.
2. What features can members with unverified contacts use? Decide how password recovery will work while verification is parked.
3. What password policy, adaptive hash parameters, and throttling rules should apply?

Sources: [decision log](../../../docs/DECISION_LOG.md), [authentication decisions](../../../docs/07-authentication/Authentication_Decisions_v1.0.md), [session specification](../../../docs/07-authentication/Authentication_Session_Specification_v1.0.md), and [implementation status](../../../docs/IMPLEMENTATION_STATUS.md).
