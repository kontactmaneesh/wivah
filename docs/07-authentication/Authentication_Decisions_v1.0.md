# Wivah — Authentication Decisions v1.0

## Approved registration rule

- MVP registration and login use **email OTP only**.
- The initial signup screen collects only the user's email address; profile details are not collected before email verification.
- A valid email address is required and must be verified before account activation.
- Mobile number is optional profile/contact information in MVP; it is not an authentication or verification channel.
- Mobile OTP verification and SMS delivery are deferred to Phase 2.
- The user may add or update a mobile number without OTP verification in MVP only if the product explicitly labels it as unverified and does not use it for recovery, authentication or contact exchange.
- Email values must be unique; mobile uniqueness/normalisation should be enforced when a mobile number is supplied.
- Users may have email-only, mobile-only or both verified contact methods.

## Approved login rule

- Login is passwordless and uses OTP sent to a registered email or mobile number.
- Passwords are not required for the MVP.

## Approved OTP/session decisions

- OTP: 6 digits, valid for 5 minutes.
- Resend cooldown: 60 seconds.
- Maximum verification attempts: 5 per challenge.
- Maximum sends: 5 per contact per rolling hour and 20 per IP per rolling hour, with additional risk-based controls.
- Sessions: multiple devices allowed; 30-minute idle timeout; 7-day absolute maximum lifetime.
- Logout: current session and all sessions.
- Recovery: verified secondary contact or audited admin-assisted recovery.

See `Authentication_Session_Specification_v1.0.md` for full security requirements and API/data implications.


## Approved authentication channel change — 2026-12-13

The MVP is email-only for OTP authentication. Resend is the selected email delivery provider. Mobile number is optional and remains unverified in MVP; SMS OTP and mobile verification are deferred to Phase 2. The previously approved either-email-or-mobile registration rule is superseded for MVP. Preserve a provider adapter boundary so a future SMS provider can be added without changing OTP generation, challenge validation or session management.

## Approved MVP signup destination — 2026-12-15

- Signup begins with email only and continues to the six-digit email OTP verification screen.
- After successful registration verification, send the member to the existing member dashboard at `/dashboard`.
- The current dashboard is a preview using sample data. Profile setup/onboarding after verification is deferred and must be decided before implementing that follow-up flow.

## Pending signup follow-up

- Revisit whether newly registered members should complete profile setup/onboarding before reaching the dashboard. Until that decision is made, keep the approved MVP destination as the current dashboard.

## Local development access

- Real member login and signup continue to require email OTP; do not accept an email address alone as authentication.
- During local development, a clearly labeled demo preview may open sample dashboard data without creating an account or session.
- Keep the demo preview route available only in development builds. It must redirect away in production.
- Real-user OTP remains the authentication requirement, but Resend setup and live email verification are deferred until a sender domain is available.
