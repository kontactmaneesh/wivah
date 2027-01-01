# Wivaah — Authentication Decisions v1.1

**Approved:** 2026-12-31. This version supersedes v1.0 for member registration, login, enrollment and recovery. The prior document remains historical.

## Registration and login

- Every new member must verify a normalized email address with a six-digit OTP that expires after five minutes before creating a password. Mobile is optional and remains unverified; SMS is deferred.
- Successful registration verification creates no user or session. It issues a random, HttpOnly, purpose-bound, single-use proof that expires after ten minutes. Password, verified account, MEMBER role, private profile draft and new session are created atomically when that proof is consumed.
- New passwords use 10–128 NFC-normalized Unicode code points. Spaces and password managers are allowed; character classes are not required. Reject passwords on the common-password blocklist.
- The approved ten-character minimum is an MVP trade-off against the NIST 15-character single-factor recommendation. It increases guessing risk. Argon2id, generic errors, rate limits and session revocation are compensating controls, not equivalent protection. Review the minimum before broad rollout.
- Returning members sign in with email/password. Preserve eligible legacy mobile/password login and existing sessions. Do not let a login mark an email verified.

## Recovery, enrollment and email addition

- Password recovery is available only through an active member's verified email. Return a neutral response for unknown, unverified, disabled and eligible accounts.
- Recovery verification never creates a session. Its single-use proof expires after ten minutes. Successful reset revokes all active sessions, queues a security notice to the verified email, and requires normal login.
- Eligible verified legacy members without a password may enroll through a purpose-bound email OTP and ten-minute single-use proof. Enrollment does not create an authentication bypass.
- Authenticated members may add and verify an email on their existing account. Require current-password recheck, CSRF and same-origin checks; bind the OTP proof to the member and requested address. Never merge accounts.
- A locked-out legacy member without a verified email receives no bypass. Support must establish identity through an approved, independent verification method before an authorized account change; do not rely on an unverified contact. The owner must approve and document that operational procedure before launch.

## Verification and throttling

- Store keyed OTP verifiers, never plaintext OTPs. A successful code consumes its challenge and creates only the proof allowed by its purpose.
- Failed verification limits are ten per normalized email and fifty per client IP in a rolling 15-minute window. Both are configurable, database-backed and shared across challenges. Resending does not reset either budget. Keep five attempts per challenge, a 60-second resend cooldown, five sends per email/hour and twenty sends per IP/hour.
- Check request Origin on anonymous OTP writes; authenticated writes also require the existing double-submit CSRF token. Proofs are never returned in JSON or put in URLs/local storage.
- Return generic authentication, recovery and duplicate-registration errors. Never reveal whether an address is registered.

## Sessions and account boundaries

- Use Argon2id and opaque server-side sessions in HttpOnly cookies. Preserve multiple devices, 30-minute idle timeout, seven-day absolute lifetime, current-session logout and all-session logout.
- Member password sessions require an active MEMBER role and must not grant ADMIN access. Admin MFA remains a separate requirement; this change does not alter admin authentication.
- Preserve account IDs, password hashes, roles, session records, profile drafts, consent and sharing rules. No account merge or automatic contact verification.

## Provider and scope

- Resend sends transactional email through the existing PostgreSQL outbox. Wivaah owns code generation, proof purpose, expiry, verification, throttling and sessions.
- This decision approves Phase 3 member behavior only. Hosted retry scheduling, webhook evidence, monitoring and deployment remain Phase 4/5 work and require separate release approval. Do not upgrade paid infrastructure or add a microservice.
- Domain: `auth.wivaah.com`; sender: `Wivaah <verify@auth.wivaah.com>`.

## History

- 2026-12-12: either email or mobile registration/verification approved.
- 2026-12-13: email-only passwordless OTP superseded that choice.
- 2026-12-17: interim email-or-mobile/password flow parked OTP.
- 2026-12-31: this version approves mandatory verified-email registration, email/password login, verified-email recovery, optional mobile and the controls above.
