# Wivaah — Authentication and Session Specification v1.0

**Status:** Interim no-OTP/password decisions approved on 2026-12-17. Future email and mobile OTP requirements are retained but are not enabled by the interim flow.

## 1. Interim registration and contact handling

- The first registration step accepts exactly one identifier: a valid email address or a mobile number.
- A new user continues to account setup and creates a password. Existing users use the same identifier and password to log in.
- The account may be used after password-based registration/login, but supplied email and mobile contacts remain explicitly **unverified** until the future OTP flow verifies ownership.
- Normalize email for uniqueness and mobile numbers to E.164 before uniqueness checks. Either identifier may be added later; each supplied identifier is unique across accounts.
- Never use an unverified contact for password recovery, sensitive notifications that imply ownership, or consent-based contact exchange.
- Do not provide a public contact-existence lookup. Always show a neutral “If you already have an account, log in” prompt. Duplicate registration and login failures must use generic responses and be rate-limited.
- Passwords are hashed with a modern adaptive password-hashing algorithm. Do not store plaintext or reversible passwords. The exact algorithm/settings and password policy must be approved before implementation.
- OTP is not required or sent in this interim signup/login flow.

## 2. Future email/mobile OTP requirement (parked)

- The product must support OTP delivery to **email and mobile/SMS** in a future milestone. OTP is parked for the interim flow, not removed from the product plan.
- Resend is the selected email provider. The SMS provider is not selected; India DLT requirements, sender configuration, price/limits, delivery receipts, retries and failure behavior remain open.
- Provider adapters must keep OTP generation, challenge validation, rate limits and sessions in Wivaah; providers only deliver generated codes.
- OTP purpose and requirement remain open: decide whether it verifies signup contacts, contact changes, password recovery, login, or some combination, and whether users select one channel or can use both.
- Retain these proposed defaults for review before re-enabling OTP: six digits, five-minute expiry, 60-second resend cooldown, five attempts per challenge, five sends per contact per rolling hour, and 20 sends per IP per rolling hour.

## 3. Session decisions and future OTP defaults

| Setting | Approved value |
|---|---:|
| Interim authentication | Identifier (email or mobile) + password; no OTP |
| Future OTP channels | Email and mobile/SMS; OTP use cases and requirements pending |
| Future email delivery provider | Resend selected |
| Future SMS delivery provider | Not selected |
| Proposed future OTP length / validity | 6 digits / 5 minutes |
| Proposed future resend cooldown | 60 seconds |
| Proposed future attempts / sends | 5 attempts/challenge; 5 sends/contact/hour; 20 sends/IP/hour |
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

## 6. Password recovery and contact changes

- Interim recovery is **not yet approved**. Do not send reset links/codes to unverified contacts. Decide an interim support process before enabling real accounts.
- Future recovery may use OTP delivered to a verified email or mobile contact; channel policy and admin-assisted fallback must be approved first.
- Adding/changing a contact requires re-authentication with the account password. The new contact remains unverified until the future OTP flow verifies it.
- Contact replacement and recovery must be audited, must not silently replace a contact, and must revoke/rotate sessions as appropriate. Notify already-verified contacts where possible after verification capability exists.

## 7. API operations

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/register` | Create an account from an email or mobile identifier and password; use a generic duplicate response |
| POST | `/api/v1/auth/login` | Verify identifier and password and issue a server-side session |
| POST | `/api/v1/auth/logout` | Revoke the current session |
| POST | `/api/v1/auth/logout-all` | Revoke all sessions |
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

The password-based register/login operations are the interim implementation target. OTP routes represent the parked future requirement; before enabling them, define channel-aware DTOs for email/SMS, response codes, provider integration and operational runbooks in OpenAPI.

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

- 2026-12-12: Initially approved either-email-or-mobile registration and verification.
- 2026-12-13: Superseded that choice with email-only passwordless OTP; Resend selected, mobile/SMS deferred.
- 2026-12-17: Superseded OTP as the interim registration/login mechanism. Use email-or-mobile plus password, leave contacts unverified and park OTP. Future OTP must support both email and mobile; SMS provider and OTP use cases remain open.
- Previously proposed OTP/security defaults (six-digit code, 60-second cooldown, five attempts, five sends/contact/hour, 20 sends/IP/hour) are retained for reassessment before the future OTP milestone.


## 11. Planned provider handling for the future OTP milestone

### Provider
- Resend is the selected email delivery provider for future OTP delivery.
- An SMS provider is not selected. MSG91 has not been approved; compare providers and verify India DLT requirements before selection.
- Implement both providers behind an adapter/interface. OTP generation and verification stay in Wivaah.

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

### Mobile/SMS handling
- Mobile identifiers are allowed in the interim password flow, but remain unverified until OTP verification is implemented.
- Do not send SMS until the provider, India DLT registration/template requirements, pricing, rate limits and delivery/failure behavior are approved.
