# Require verified email before member registration

## Why

The password pilot activates accounts without checking ownership. The existing OTP path starts a session on verification, even for recovery. Wivaah needs one production registration path and a safe way for existing members to continue signing in and recover access.

## What Changes

- **BREAKING** New signup requires verified email. Collect a password only after a six-digit, five-minute email OTP succeeds. A ten-minute single-use signup proof permits completion. Mobile is optional. SMS is deferred.
- **BREAKING** Returning members use email and password. Retire unrestricted OTP sign-in and direct password signup after compatible access paths are available. Preserve legacy members, valid sessions, private drafts and consent.
- Apply the approved 10–128 character policy to new passwords and resets with no required character classes. Record the MVP exception to the 15-character single-factor recommendation.
- Recover through verified email OTP without creating a session. Separate enrollment, registration, verification and recovery authority.
- Reuse the existing Resend outbox and signed webhook handler. Add durable retry scheduling, verification throttles, hosted safeguards, monitoring and reversible rollout on Vercel. No paid upgrade or separate delivery service.

## Capabilities

### New Capabilities

- `authentication-email-delivery`: transactionally queued mail, provider delivery evidence, bounded retries and environment safeguards.

### Modified Capabilities

- `member-authentication`: verified signup, password policy, compatibility, login, recovery and purpose-specific authorization.

## Impact

React member access, NestJS auth/session/email modules, Prisma/PostgreSQL, OpenAPI, Cloudflare DNS, Resend and two Vercel projects. Preserve Wivaah branding and existing technical names. No changes to admin privileges, contact visibility, SMS or member matching.

**Decision record, 2026-12-31, proposal v1.0.** Owner-approved Phase 3–5 decisions above supersede the signup and login policies of [December 13](../../../docs/DECISION_LOG.md#2026-12-13--email-only-otp-for-mvp-historical-superseded-for-interim-flow-on-2026-12-17) and the [December 17 interim policy](../../../docs/07-authentication/Authentication_Decisions_v1.0.md). Preserve the [pilot history](../archive/2026-12-20-interim-password-auth/design.md), [session rules](../../../docs/07-authentication/Authentication_Session_Specification_v1.0.md), [monolith and outbox](../../../docs/02-architecture/SDAD.md) and [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md). Phase 1 and local Phase 2 passed, including Gmail and session refresh. Signed delivery tracking remains to prove.

**Approved implementation decisions, 2026-12-31.** Signup, password enrollment and recovery proofs are single-use and expire ten minutes after issuance. Failed verification budgets are configurable at ten per normalized email and fifty per client IP in a rolling fifteen-minute window. Resending does not reset either budget. Authenticated members can add and verify their own email. A locked-out legacy member with no verified email receives no authentication bypass. Provide a documented support procedure that verifies identity using an approved independent method before staff make any account change. Preserve existing sharing rules.

**Release gates.** Confirm scheduler eligibility, database capacity, retention and recovery objectives before launch. This proposal authorizes no deployment or spending.
