# Wivaah — Authentication Decisions v1.0

## Current interim registration and login decision — 2026-12-17

- Park OTP for the current registration/login flow. Do not require or send an OTP during initial signup or password login.
- The first signup step accepts **one identifier: email address or mobile number**. Both may be added to the account later.
- A new user continues to account setup with a password. A returning user signs in with the same identifier and password.
- Store supplied email/mobile identifiers as **unverified** until the future contact-verification flow is completed. Do not use an unverified contact for account recovery or claim it as verified contact information.
- Account/session access is based on the password and server-side session, not proof of ownership of the supplied email or mobile number.
- Do not expose a contact-existence lookup. Use a neutral prompt that always offers login (for example, “If you already have an account, log in”) and a generic duplicate-registration response.
- Email and normalized mobile identifiers must each be unique when supplied. A user may add the other identifier later.
- Passwords must be stored using a modern adaptive password hash; never store plaintext or reversible password values. The concrete hash algorithm, minimum length, throttling values and password policy must be documented before implementation.
- Until OTP is implemented, password recovery through an email/mobile contact is unavailable. Decide and document the interim recovery process before enabling real accounts.

## Future contact verification — planned, not yet specified for implementation

- Wivaah must provide OTP delivery to **email and mobile/SMS** in a future milestone. OTP is parked for the current flow, not removed from the product plan.
- Resend remains the selected email delivery provider. An SMS provider has not been selected; provider selection, account configuration, delivery failures and cost/limits remain open.
- Use provider adapters so OTP generation, challenge validation, rate limits and session management remain in Wivaah. Email and SMS providers only deliver the generated code.
- Future OTP use cases (registration/contact ownership, contact changes, recovery, or an additional login step), whether either channel is mandatory, and channel fallback rules remain to be approved.
- Existing OTP security defaults remain proposed for that future flow: six digits, five-minute expiry, 60-second resend cooldown, five attempts per challenge, five sends per contact per rolling hour, and 20 sends per IP per rolling hour. Reconfirm before enabling delivery.

## Other authentication/session decisions

- Authentication is password-based for the interim flow. After successful password verification, issue an opaque server-side session in an HttpOnly cookie; never return or store raw session secrets in browser storage.
- Preserve the approved session targets unless changed during implementation: multiple devices, 30-minute idle timeout, seven-day absolute maximum, current-session and all-session logout.
- Apply server-side rate limiting to registration, login, password changes and session creation. Use generic authentication errors to reduce account enumeration.
- Protect cookie-authenticated state-changing operations with the established CSRF and Origin checks.
- Admin accounts still require MFA. The admin factor/flow remains separately unspecified; member password login alone does not satisfy admin MFA.

## Pending decisions

- Interim recovery for users who forget a password before OTP is available.
- Password policy and adaptive hash configuration, plus rate limits and lockout/friction behavior.
- Whether unverified accounts may use every member feature or have a restricted period/feature set.
- When/how to prompt users to verify their email/mobile after the OTP capability is added.
- SMS provider, sender/configuration, webhook or delivery receipt support, retry behavior, and budget/volume limits.
- Which flows must use OTP in the future and whether users can choose email versus mobile as their verification channel.
- Signup destination remains the approved `/dashboard` sample destination; actual onboarding after successful registration remains deferred.

## Local development access

- The local demo preview may open sample dashboard data without creating an account or session.
- Keep demo-only routes and the fictional Rahul profile preview restricted to development; they are not substitutes for real authentication.

## Decision history

- 2026-12-12: Initially approved either-email-or-mobile registration and verification.
- 2026-12-13: Superseded that decision with email-only passwordless OTP through Resend; mobile/SMS was deferred to Phase 2.
- 2026-12-15: Approved email-only OTP signup UI and `/dashboard` destination.
- 2026-12-17: Superseded OTP as the immediate signup/login mechanism. Interim flow uses email-or-mobile plus password, keeps contact identifiers unverified, and parks OTP while retaining a future requirement for email and mobile OTP. See current decisions above.
