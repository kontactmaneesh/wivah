# Wivah — Authentication and Session Specification v1.0

**Status:** Approved MVP decisions, with implementation security limits specified below.

## 1. Registration and contact verification

- MVP registration requires a valid email address.
- MVP login and account verification use email OTP only, delivered through Resend.
- Email must be verified before the account becomes `ACTIVE`.
- Mobile number is optional profile/contact information and is not an authentication channel in MVP.
- Mobile OTP verification and SMS delivery are deferred to Phase 2.
- A mobile number stored in MVP must be marked unverified and must not be used for login, account recovery or consent-based contact exchange.
- Email values must be unique. Mobile values, when supplied, must be normalised and unique where present.
- Passwords are not part of the MVP authentication flow.

## 2. Passwordless login

- Login is passwordless: user enters a registered email address or mobile number and requests an OTP.
- OTP verification creates an authenticated server-side session.
- Do not reveal whether an unrecognised contact exists. Use a neutral response such as: “If this contact is registered, an OTP will be sent.”
- Login and registration OTP challenges must be purpose-bound; an OTP issued for one purpose cannot be used for another.

## 3. Approved OTP and session decisions

| Setting | Approved value |
|---|---:|
| MVP OTP channel | Email only (Resend) |
| Mobile OTP/SMS | Deferred to Phase 2 |
| OTP length | 6 digits |
| OTP validity | 5 minutes |
| Resend cooldown | 60 seconds |
| Maximum verification attempts per challenge | 5 |
| Maximum OTP sends per contact | 5 per rolling hour |
| Maximum OTP sends per IP | 20 per rolling hour, subject to risk controls |
| Session idle timeout | 30 minutes |
| Maximum session lifetime | 7 days |
| Concurrent devices | Multiple devices allowed |
| Logout | Current device and all devices |
| Account recovery | Verified secondary contact OR admin-assisted recovery |

Rate limits are initial production defaults and should be configurable. Apply additional IP/device risk throttles and abuse monitoring; do not rely on IP limits alone.

## 4. OTP security requirements

- Generate cryptographically secure, unpredictable six-digit OTPs.
- Store only a keyed hash/HMAC of the OTP (or equivalent protected verifier), never plaintext.
- Compare verifiers in constant time where applicable.
- Invalidate OTP after successful use, expiry, maximum attempts, or replacement by a newly issued challenge.
- Enforce resend cooldown and rolling-window limits on the server.
- Do not disclose OTPs in logs, analytics, traces, error messages or support tooling.
- Return generic errors for invalid, expired, used or unknown challenges where practical.
- Apply per-contact, per-IP and device/risk-based throttling; add CAPTCHA or additional friction when abuse signals justify it.

## 5. Session lifecycle

- Use opaque, high-entropy session identifiers in `HttpOnly`, `Secure` (production), appropriately configured `SameSite` cookies.
- Keep session state server-side; do not return raw session tokens in JSON or store them in browser local storage.
- Rotate the session identifier after successful authentication and other privilege-boundary changes.
- Enforce a 30-minute idle timeout and an absolute lifetime of 7 days. Activity must not extend the absolute lifetime beyond 7 days.
- Support multiple simultaneous sessions per user, each associated with device metadata (coarse device label, created/last-seen timestamps, IP metadata subject to retention policy).
- `POST /auth/logout` revokes the current session. `POST /auth/logout-all` revokes every active session for the user.
- Provide a session listing/revocation capability so users can review and terminate other sessions.
- Protect cookie-authenticated state-changing requests against CSRF; validate Origin/Referer where appropriate and use a CSRF token strategy.
- The current browser API uses a random double-submit token: authenticated `GET /auth/csrf` sets a readable `wivah_csrf` cookie and returns its value; state-changing API calls send the same value in `X-CSRF-Token`. The API also requires the request Origin (or Referer origin) to match `WEB_ORIGIN`.

## 6. Account recovery and contact changes

- In MVP, account recovery uses the verified email address; an unverified mobile number must never be used for recovery.
- If the user cannot access the verified email, provide an admin-assisted recovery process with documented evidence checks, restricted permissions, reason capture and immutable audit events.
- Admin-assisted recovery must not allow an administrator to silently replace a contact method. Notify existing verified channels where possible and apply a security hold/review period before sensitive actions.
- Adding/changing an email or mobile number requires OTP verification of the new contact. Where the existing contact is accessible, require re-authentication or confirmation through it as an additional safeguard.
- Recovery and contact-change flows must revoke or rotate sessions as appropriate and notify verified contact channels where possible.

## 7. Suggested API operations

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/otp/request` | Request registration/login/recovery OTP with explicit purpose |
| POST | `/api/v1/auth/otp/verify` | Verify OTP and complete the relevant flow |
| POST | `/api/v1/auth/otp/resend` | Resend subject to cooldown and limits |
| GET | `/api/v1/auth/session` | Return current session and safe user summary |
| GET | `/api/v1/auth/sessions` | List the user's active sessions |
| DELETE | `/api/v1/auth/sessions/:sessionId` | Revoke one session owned by the user |
| POST | `/api/v1/auth/logout` | Revoke current session |
| POST | `/api/v1/auth/logout-all` | Revoke all sessions |
| POST | `/api/v1/auth/contacts` | Start adding a secondary contact |
| POST | `/api/v1/auth/recovery/request` | Start recovery using a verified alternate contact |
| POST | `/api/v1/auth/recovery/admin-request` | Submit an admin-assisted recovery request |

Exact DTO schemas, response codes, delivery-provider integration and admin evidence procedures must be detailed in OpenAPI and operational runbooks before implementation.

## 8. Database implications

Recommended logical records:

- `otp_challenges`: user/contact identifier, channel, purpose, protected OTP verifier, expiry, attempt count, resend metadata, consumed/revoked timestamps.
- `sessions`: user ID, hashed session identifier, created/last-seen/idle-expiry/absolute-expiry/revoked timestamps, device metadata.
- Contact verification fields: independent email/mobile verification state and timestamps.
- `account_recovery_requests`: requester, recovery route, status, reason, reviewer, timestamps and audit references.
- `audit_logs`: security events such as OTP throttling, recovery decisions, contact changes and global logout.

Never persist plaintext OTPs or raw session secrets. Define retention and deletion periods for challenge, session and IP/device metadata in the data-retention policy.

## 9. Admin security

- Admin accounts must use MFA in addition to the normal account authentication flow.
- Apply stricter rate limits and alerting to admin authentication and recovery operations.
- Admin-assisted recovery requires an authorised role, a recorded reason and audit trail; high-risk contact replacement should require a second reviewer where operationally feasible.

## 10. Decision history

- 2026-12-12: Initially approved either-email-or-mobile registration and verification; this channel decision was superseded on 2026-12-13 by email-only MVP authentication.
- 2026-12-13: Approved email-only OTP authentication for MVP using Resend. Mobile is optional and unverified; SMS/mobile OTP is deferred to Phase 2.
- 2026-12-12: Security defaults specified: six-digit OTP, 60-second resend cooldown, five attempts per challenge, five sends/contact/hour, 20 sends/IP/hour, 30-minute idle timeout.


## 11. MVP delivery provider and failure handling — approved 2026-12-13

### Provider
- Resend is the selected MVP email delivery provider.
- Do not integrate an SMS provider in MVP. MSG91 was evaluated as a candidate but is not approved or required for MVP.
- Keep delivery behind a provider adapter/interface so Phase 2 can add an SMS provider without moving OTP generation or verification into the provider.

### Email delivery lifecycle
- Persist the OTP challenge and an email-delivery/outbox record before attempting delivery.
- Send through Resend using a stable idempotency key for a logical delivery attempt where supported.
- Store provider message ID, attempt count, timestamps and delivery state; never store the OTP in delivery logs.
- Distinguish `QUEUED`, `ACCEPTED`, `DELIVERED`, `BOUNCED`, `FAILED` and `UNKNOWN` delivery outcomes. Provider acceptance is not proof of inbox delivery.
- Verify Resend webhook signatures before accepting event updates. Process webhook events idempotently and tolerate duplicate/out-of-order events.
- Retry transient network/provider failures with bounded exponential backoff, respecting the OTP's remaining validity. Do not retry permanent invalid-recipient/bounce failures indefinitely.
- On provider timeout with unknown outcome, reconcile using the provider message/request identifier or webhook before issuing duplicate sends where possible.
- If delivery cannot be completed, keep the account unverified, show a neutral retry/support message, and allow resend only under existing cooldown and rate limits.
- An OTP is invalid after its five-minute expiry even if the email arrives late.
- Never activate an account solely because the provider accepted a send request.

### Configuration and operations
- Configure `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `RESEND_WEBHOOK_SECRET` as server-side secrets/configuration.
- Use a verified sending domain and configure the DNS records required by Resend before production.
- Do not expose provider credentials to React.
- Monitor delivery failure/bounce rates, queue age, webhook verification failures and provider API errors.
- Provider secrets must be rotatable without code changes.

### Mobile handling in MVP
- Mobile is optional and marked unverified. Do not use it as a login, recovery or verified contact route.
- Do not send SMS in MVP, including fallback SMS.
- Phase 2 must separately approve an SMS provider, India DLT registration/template requirements, pricing and failure handling before enabling mobile OTP.
