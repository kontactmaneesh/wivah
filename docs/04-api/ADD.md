# Wivaah — API Design Document (ADD)

**Document version:** 2.2
**API style:** REST  
**Backend:** NestJS  
**API specification:** Swagger / OpenAPI  
**Status:** Working API baseline; guest search and public-summary route contracts are implemented and documented

> Reconstructed from project decisions available in the conversation. This is not a verbatim conversion of the original API PDF and endpoint details must be validated before implementation.

## 1. Purpose

Describe REST API conventions, authentication, authorization, major endpoint groups and critical workflow contracts for Wivaah.

## 2. API principles

- REST over HTTPS.
- JSON request and response bodies unless an upload is performed directly to object storage.
- Backend is authoritative for validation, business rules and authorization.
- Document endpoints using Swagger/OpenAPI.
- Use consistent error responses and HTTP status codes.
- Use pagination for list/search endpoints.
- Do not return raw session tokens in JSON when using secure cookie sessions.

## 3. Authentication

Use secure session-based authentication.

Cookie guidance:
- `HttpOnly`
- `Secure` in production
- appropriate `SameSite`
- suitable expiry and rotation/revocation rules

Apply CSRF protection appropriate to the cookie-authentication design.

### Illustrative endpoint groups

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Register account |
| POST | `/auth/login` | Sign in |
| POST | `/auth/logout` | End session |
| GET | `/auth/session` | Get current session/user |
| GET | `/auth/csrf` | Return a CSRF token for the authenticated browser session |
| POST | `/auth/verify` | Complete configured verification |

Exact request/response fields and verification mechanism remain to be confirmed.

## 4. User endpoints

Implemented endpoint group (under the configured `/api/v1` prefix):

| Method | Path | Purpose |
|---|---|---|
| GET | `/users/me` | Get current user |
| PATCH | `/users/me` | Update permitted account details |
| GET | `/users/me/profiles` | List profiles accessible to current user |

## 5. Profile endpoints

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| POST | `/profiles` | Create a profile |
| GET | `/profiles/:profileId` | Get a profile subject to access rules |
| PATCH | `/profiles/:profileId/draft` | Update a draft |
| POST | `/profiles/:profileId/revisions` | Create a new revision |
| POST | `/profiles/:profileId/submit` | Submit current revision for review |
| GET | `/profiles/:profileId/revisions` | List authorised revision history |

An edit to an approved profile must create a new revision. It must not mutate the currently published revision.

### Implemented private member drafts and review submission — 24 December 2026

These endpoints require an active verified session cookie. `GET /auth/csrf` returns a double-submit token and sets the matching `wivah_csrf` cookie. Cookie-authenticated write requests must include that value in `X-CSRF-Token` and have an `Origin` (or `Referer`) matching the configured `WEB_ORIGIN`.

| Method | Path | Behavior |
|---|---|---|
| GET | `/api/v1/profiles/me` | List profiles created by the signed-in user with their current draft and required-field completion. `meta.primaryProfileId` identifies the earliest profile for the dashboard. |
| POST | `/api/v1/profiles` | Create a `PRIVATE` profile and its first empty `DRAFT` revision |
| PATCH | `/api/v1/profiles/:profileId/draft` | Update supported fields on the creator’s draft revision only |
| POST | `/api/v1/profiles/:profileId/submit` | Submit the current saved revision for review with `{ revisionId, revisionUpdatedAt }`; requires CSRF, ownership and an unchanged revision version |

The editor supports basic information, location, education, career, headline and about-me fields. Draft saves may be incomplete. The server calculates completion across `displayName`, `gender` (plus description when self-described), `dateOfBirth`, `maritalStatus` (plus details for Other), `countryCode` and `city`. Submission revalidates those fields and the adult-only rule on the server. Missing requirements return HTTP 409 with `message` and `fields`; stale, duplicate, and concurrent state changes also return HTTP 409. The draft update uses a revision status and timestamp condition so it cannot overwrite a submitted revision.

`GET /profiles/me` returns the owner’s latest `DRAFT` or `PENDING_APPROVAL` revision and `submittedAt`, with `Cache-Control: private, no-store`. Submission atomically changes both profile and revision to `PENDING_APPROVAL`; visibility remains `PRIVATE` and `publishedRevisionId` remains unset. The pending revision is read-only. The anonymous search/summary API remains restricted to approved public revisions, so submission does not make a profile discoverable. Guardian/editor profile-access grants, admin review decisions, publication, photo moderation, and editing the remaining profile sections are not implemented in this slice.

### Owner profile drafts and saved-revision preview — local password pilot

These authenticated routes use the member session cookie. Draft writes also require the double-submit CSRF token and matching origin. Owner responses are private and use `Cache-Control: private, no-store`.

| Method | Path | Behavior |
|---|---|---|
| GET | `/api/v1/profiles/me` | List the signed-in owner's profile records and latest revision across draft, pending, approved, changes-requested, or rejected states; includes the latest decision and correction-draft metadata |
| GET | `/api/v1/profiles/:profileId/review-status` | Return the owner's current profile/revision status and latest admin decision with its reason and timestamp |
| POST | `/api/v1/profiles/:profileId/corrections` | For an owned `CHANGES_REQUESTED` profile, create the next private draft revision from the reviewed revision. Repeat starts return the existing correction draft; other states return HTTP 409 |
| PATCH | `/api/v1/profiles/:profileId/draft` | Save supported fields only to the owner's editable draft, including a correction draft; accepts optional positive integer `heightCm`, `preferredHeightMinCm`, and `preferredHeightMaxCm` without a product-specific upper bound; rejects a preferred maximum below the minimum |
| GET | `/api/v1/profiles/:profileId/preview` | Return an allowlisted view of the owner's saved revision; does not use unsaved browser values, return protected fields, or change workflow state |
| POST | `/api/v1/profiles/:profileId/submit` | Submit the current saved draft revision, including a correction revision, for admin review |

The saved-revision preview is owner-only and is not the public profile endpoint. It omits exact date of birth, account email/mobile, personal and preferred height values, and partner preferences. See the privacy matrix for the projection boundary. Profile completion and submission continue to use exactly six required details; height and other supported optional fields do not block submission.

For a changes-requested profile, **Make corrections** creates the next private revision without changing the reviewed revision or its admin decision. The owner can save and preview that draft, then resubmit it through the normal saved-revision and eligibility checks. A successful resubmission becomes private and read-only while pending. Rejected-profile retry and editing/withdrawing a pending submission are outside this slice. The admin queue identifies resubmissions and shows the prior reviewed revision and reason. See the [correction/resubmission decision](../DECISION_LOG.md#2026-12-26--member-corrections-and-resubmission-approved).

### Local mock member profile preview — development only

This endpoint is a local UI preview bridge, not part of the production member API contract. It stores the fictional Rahul sample's ten-section editor values in the dedicated `local_mock_profile_drafts` PostgreSQL table. It is enabled only when `NODE_ENV=development` and `LOCAL_MOCK_MEMBER_ENABLED=true`; the API guard also requires the configured `WEB_ORIGIN`, a loopback client address, and a loopback Host header. Disable it in every hosted environment.

| Method | Path | Behavior |
|---|---|---|
| GET | `/api/v1/dev/mock-member/profile` | Read the singleton local mock profile draft; returns `fields: null` before its first save |
| PUT | `/api/v1/dev/mock-member/profile` | Replace the saved mock profile field map after checking field names, string values, field lengths, and request size |

The mock editor uses fictional values and does not create a `User`, `Profile`, or authenticated session. The Photo section remains filename preview only. This JSON persistence is scoped to the local mock; real member profile fields are stored through the typed authenticated draft API. Neither editor implements photo upload or matching/ranking changes.

## 6. Profile access and guardian endpoints

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| POST | `/profiles/:profileId/access-requests` | Request profile access |
| POST | `/profiles/:profileId/access-requests/:requestId/approve` | Grant access after owner consent |
| GET | `/profiles/:profileId/access` | List authorised access grants |
| DELETE | `/profiles/:profileId/access/:accessId` | Revoke access |

The backend must validate the actor's authority and record consent/authorization. Access types include `OWNER`, `GUARDIAN`, `EDITOR` and `VIEWER`.

## 7. Photo upload endpoints

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| GET | `/photos/mine/:profileId` | List the owner's photos |
| POST | `/photos/mine/:profileId` | Reserve a slot; returns the photo ID and short-lived upload URL (or `null` for local development) |
| POST | `/photos/:photoId/confirm` | Confirm uploaded bytes (multipart `photo` only for local development) |
| POST | `/photos/mine/:profileId/:photoId` | Manage photo with `action`: `remove`, `guest`, `private`, `primary` or `earlier` |
| GET | `/photos/owner/:photoId` | Get an owner's private thumbnail URL |
| GET | `/photos/member/:profileId/:photoId/:size` | Get an authorized member derivative URL (`thumb` or `display`) |
| GET | `/public/photos/:profileId/:photoId/:size` | Get a permitted guest derivative URL (`thumb` or `display`) |
| GET | `/admin/photos` | List pending photos excluding the admin's own profiles |
| GET | `/admin/photos/:photoId` | Get a pending photo's private display URL |
| POST | `/admin/photos/:photoId` | Decide with `decision` (`APPROVED` or `REJECTED`) and required `reason` on rejection |

The browser uploads bytes directly to the private R2 bucket using the signed URL. The backend validates permissions and stores metadata. Read URLs must be short-lived and issued only after access checks. R2 uses `R2_ACCOUNT_ID`, `R2_BUCKET`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` in the API environment; use bucket-scoped credentials and never configure these in the web app. Local development uses the API's private filesystem adapter when R2 is not configured.

## 8. Search and discovery

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| GET | `/profiles/search` | Search eligible profiles |
| GET | `/profiles/:profileId/public` | Retrieve only fields permitted for the caller |

Search must return only approved, published profiles that satisfy profile status and visibility rules. Apply pagination and validate filter inputs. Do not rely on frontend filtering to protect private data.

### Public guest access — approved 15 December 2026

`GET /profiles/search` and `GET /profiles/:profileId/public` support anonymous guest requests and signed-in read-only discovery. For every caller, both endpoints must return only approved, published, discovery-eligible profiles whose profile visibility is `PUBLIC`, whose creator account is `ACTIVE`, and must apply the public projection in `../06-privacy/Wivaah_Privacy_Matrix_v1.2.md`. A profile detail request must not reveal fields or photos that are not in that projection. The member UI session gate is for navigation only; it does not expand the public API projection.

Implemented guest-search query parameters are:

| Parameter | Required | Validation / behavior |
|---|---:|---|
| `category` | Yes | `BRIDE` or `GROOM`; maps to `WOMAN` or `MAN`. There is no All option. |
| `minAge` | No | Integer from 18 to 100, inclusive. |
| `maxAge` | No | Integer from 18 to 100, inclusive; must be at least `minAge` when both are supplied. |
| `city` | No | Non-empty, trimmed text up to 100 characters; case-insensitive exact match. Applied only when Location is public. |
| `keyword` | No | Non-empty, trimmed text up to 100 characters; case-insensitive partial match against public profession or highest-qualification fields only. |
| `page` | No | Positive integer; defaults to 1. |
| `pageSize` | No | Integer from 1 to 100; defaults to 20. |

Example: `GET /api/v1/profiles/search?category=BRIDE&minAge=24&maxAge=32&city=Bengaluru&keyword=engineer&page=1&pageSize=20`.

The search response uses the standard envelope and includes `data` plus `meta.page`, `meta.pageSize`, `meta.totalItems`, and `meta.totalPages`. Each summary may contain `id`, `displayName`, calculated `age`, `gender`, `maritalStatus`, and only those optional `city`, `countryCode`, `highestQualification`, `profession`, `headline`, and `aboutMe` values whose sections are public. Exact date of birth and contact details are never returned. Photos are omitted until the photo model and public-preview controls are implemented.

Bride is the initial UI selection. Profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender do not match either selector; they remain accessible by a valid public profile URL if otherwise public. This is an MVP limitation to revisit before broader public launch.

Public summary returns the same safe field projection without pagination. It returns `404` when a profile is not approved, published, public, or otherwise eligible; this avoids distinguishing private and nonexistent profile IDs.

Apply a filter only against a corresponding field that is visible in the public projection; filtering must not disclose hidden values through result inclusion, counts, or error differences. Use pagination and the normal validation/error envelope.

Current implementation note (19 December 2026): `keyword` searches only profile revisions whose Career or Education section is explicitly set to `PUBLIC`; those sections default to registered-user visibility. Missing section overrides for Location and About Me use their documented public defaults. A non-public override suppresses that section. The endpoints do not expose creator/account data, workflow state, revision internals, DOB, or photos. They are read-only for both guest and pilot-member discovery.

Shortlist and interest endpoints require an authenticated, eligible account. Messaging remains outside MVP. Contact exchange is available only to the two participants after an accepted interest and the required participant consent. Contact details remain unavailable through public profile, search and interest list responses.

## 9. Interests and shortlists

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| POST | `/interests` | Express interest |
| GET | `/interests/received` | List received interests |
| GET | `/interests/sent` | List sent interests |
| GET | `/interests/:interestId/notification-entry` | Resolve one participant-owned current interest entry for an inbox destination |
| POST | `/interests/:interestId/accept` | Accept interest |
| POST | `/interests/:interestId/reject` | Reject interest |
| POST | `/interests/:interestId/withdraw` | Withdraw sent interest |
| GET | `/interests/preview/:profileId` | Preview target and current member's own contacts before sending |
| GET | `/interests/:interestId/contact-preview` | Preview the current member's own contacts before accepting or consenting to a legacy interest |
| POST | `/interests/:interestId/contact-consent` | Record or refresh the current participant's consent |
| GET | `/interests/:interestId/contact-details` | Read the counterpart's contacts after acceptance and mutual consent |

Contact preview and details responses use `Cache-Control: private, no-store`. The profile preview is bound to the current member, target profile, send action and contact values. The interest preview is bound to the current member, interest, accept/consent action and contact values. Send and accept requests must present the matching preview proof. Stale proofs fail with a generic conflict and require a fresh preview. Consent is ongoing per participant and accepted interest. Contact-details reads require an active session, direct participation, an accepted interest, both participant consents, and continued profile eligibility. Only current populated email and mobile fields are returned. Contact updates are reflected automatically. Contact-change notification delivery is specified separately in the [Notifications backlog](../../openspec/changes/contact-change-notifications/proposal.md). Unrelated members, delegates, pending/declined/withdrawn interests receive no contact values. Legacy interests require separate consent from both members.
| POST | `/shortlists` | Add a profile to shortlist |
| DELETE | `/shortlists/:profileId` | Remove a profile from shortlist |

The implemented `member-shortlists` pilot adds `GET /shortlists` and `GET /shortlists/status?profileIds=<comma-separated UUIDs>` alongside POST and DELETE. All four operations require an authenticated member session. Writes require the existing origin and CSRF checks. A local fictional password-pilot account may use these operations while its own draft is incomplete; this exception remains loopback-only. Real-user eligibility for unverified contacts remains open. The [versioned pilot OpenAPI contract](openapi/password-pilot.yaml) defines request and response fields.

`GET /shortlists?page=1&search=<term>` returns 10 entries per page (page size is fixed) with `profileId`, `createdAt`, `available`, and `summary`. The optional search is trimmed, capped at 100 characters, case-insensitive, and partially matches only public display name, city, or profession. Matching occurs over the caller's saved profiles before count and pagination. Search never tests a field hidden by its profile section visibility. The summary is the current permitted public projection; when the target loses public eligibility, `available` is `false` and `summary` is `null`, without name, photo, or reason. `meta` includes page, pageSize (always 10), totalItems, and totalPages. `GET /shortlists/status` accepts 1–20 UUIDs and returns only the caller's saved IDs. `POST /shortlists` accepts `{ "profileId": "<uuid>" }` and returns `{ "data": { "profileId": "<uuid>", "saved": true }, "meta": {} }`; DELETE has the same envelope with `saved: false`. Duplicate POST and repeated DELETE are idempotent. Saving an own, missing, or ineligible target fails without exposing restricted profile data.

Prevent duplicate active interests for the same profile pair, including reverse-direction duplicates.

## 10. Admin moderation endpoints

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/approvals` | List pending submissions |
| GET | `/admin/approvals/:revisionId` | Review a submission |
| POST | `/admin/approvals/:revisionId/approve` | Approve revision |
| POST | `/admin/approvals/:revisionId/reject` | Reject revision |
| POST | `/admin/approvals/:revisionId/request-changes` | Request corrections |
| POST | `/admin/profiles/:profileId/suspend` | Suspend profile |
| POST | `/admin/profiles/:profileId/unpublish` | Remove from discovery |
| POST | `/admin/profiles/:profileId/restore` | Restore eligible profile |

Administrative endpoints require server-side admin authorization and audit logging. Admin accounts should use MFA.

## 11. Consent and notifications

Illustrative endpoint group:

| Method | Path | Purpose |
|---|---|---|
| GET | `/consents` | List consent records visible to caller |
| POST | `/consents` | Record consent |
| POST | `/consents/:consentId/withdraw` | Withdraw consent |
| GET | `/notifications` | List notifications |
| GET | `/notifications/:notificationId/target` | Resolve an owned profile review or current interest destination |
| POST | `/notifications/:notificationId/read` | Mark notification read |
| POST | `/notifications/read-all` | Mark all recipient notifications read |

The member inbox accepts `filter=all|unread`, `limit` (1–50, default 20) and the opaque `cursor` returned for that recipient and filter. The list snapshot includes `meta.unreadCount`, `nextCursor` and `catchUpPending`. Refresh page one when catch-up is pending. The owner-only target GET returns either a review section or a Received/Sent interest destination after checking current participant role and visibility. `GET /interests/:id/notification-entry` then returns the single currently available member-safe row, even when it is outside the first list page; it never includes contact values or consent proofs. After the destination loads, the client explicitly marks the item read. A single bulk update covers unread rows visible at statement start. Success responses use private, no-store. Invalid parameters return 400, missing or expired sessions 401, disallowed sessions or CSRF 403 and unavailable or foreign items 404. See the [local OpenAPI contract](openapi/password-pilot.yaml).

The first inbox read after a gap retries up to 50 missing review events from decisions and submitted corrections, and up to 50 eligible interest events, since their independent activation boundaries. Durable accepted interests can recover both sent and accepted events; declined and withdrawn requests are excluded from received recovery. Concurrent retries preserve history through the unique event key. Recovery failure leaves stored rows available and sets catchUpPending.

## 12. Authorization rules

Every protected endpoint must verify:

1. The user has a valid active session.
2. The user account is in an allowed status.
3. The user's role permits the operation.
4. The user has the required access to the specific profile.
5. The requested profile/revision is in a state that permits the operation.
6. Visibility and consent rules permit the requested data to be returned.

Do not rely on hidden UI controls as an authorization mechanism.

## 13. Response and error conventions

Use a consistent JSON response envelope. A possible convention is:

```json
{
  "data": {},
  "meta": {}
}
```

A possible error structure is:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": []
  }
}
```

These are proposed conventions to standardise in the implementation; confirm them against the original API document before coding.

Use appropriate HTTP status codes, including:
- `200` successful read/update.
- `201` resource created.
- `204` successful operation with no response body.
- `400` invalid request.
- `401` unauthenticated.
- `403` authenticated but not permitted.
- `404` resource not found or intentionally undisclosed.
- `409` state or uniqueness conflict.
- `422` semantic validation failure, if adopted consistently.
- `429` rate limit exceeded.
- `500` unexpected server error.

## 14. Validation and security

- Validate all request bodies, parameters and query strings on the server.
- Apply rate limits to login, verification and interest submission.
- Avoid exposing internal stack traces.
- Never log passwords, OTPs, session secrets or signed URLs.
- Apply safe file type, size and upload validation.
- Use short-lived signed storage URLs.
- Ensure shared links do not bypass profile visibility rules.
- Audit administrative decisions and sensitive access changes.

## 15. Transactional workflows

### Approval

Approval should run as a transaction:
1. Verify the revision is awaiting review.
2. Record the decision and reviewer.
3. Mark the revision approved.
4. Update the profile's `published_revision_id`.
5. Update profile status as appropriate.
6. Write an outbox/notification event.

If the transaction fails, the published revision must remain unchanged.

### Notifications

Persist notification/outbox work so provider outages do not undo the underlying business transaction. Delivery jobs should be retryable and idempotent.

## 16. NestJS module organisation

```text
apps/api/src/
├── auth/
├── users/
├── profile-access/
├── profiles/
├── profile-revisions/
├── photos/
├── approvals/
├── consent/
├── search/
├── interests/
├── notifications/
├── admin/
├── audit/
└── common/
```

Each module should own its DTOs, controllers, services and persistence integration as appropriate. Keep business logic out of controllers.

## 17. Testing

- Unit-test validation and business rules.
- Integration-test database constraints and transactions.
- Test authorization for every role and profile-access type.
- End-to-end test registration, profile submission, approval, search and interest workflows.
- Test signed upload/read URL expiry and access controls.
- Test rate limiting and error handling.

## 18. Open API decisions

- Exact endpoint paths and versioning convention.
- Exact request and response schemas.
- Registration and verification fields.
- Search filter and sort contract.
- Whether shortlist is represented by a dedicated table/API or another model.
- Exact error envelope and validation status conventions.
- Public profile route and shared-link behaviour.
- Idempotency strategy for sensitive write operations.

## 19. Related documents

- `../01-product/PRD.md`
- `../02-architecture/SDAD.md`
- `../03-database/DDD.md`

---

# Approved MVP API contract decisions — v1.1

**Decision status:** Approved working baseline on 12 December 2026.

## 19. Base path and conventions

- Base path: `/api/v1`.
- Transport: HTTPS.
- REST resources and JSON bodies.
- Secure session-cookie authentication; do not return raw session tokens in JSON.
- Swagger/OpenAPI is the API contract and documentation source.
- Use backend DTO validation for all inputs.
- Use page-based pagination for the MVP.
- Direct-to-R2 uploads are the exception to JSON body transfer.

## 20. Response envelope

Successful responses use:

```json
{
  "data": {},
  "meta": {}
}
```

For paginated responses:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 0,
    "totalPages": 0
  }
}
```

The default page size is 20 and the maximum page size is 100 unless an endpoint documents a stricter limit.

## 21. Error envelope

Use a consistent error shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": []
  }
}
```

Do not expose stack traces, database errors, secrets or sensitive internal implementation details. Validation details should identify the invalid field without echoing sensitive values.

## 22. HTTP status conventions

| Status | Meaning |
|---|---|
| `200` | Successful read or update |
| `201` | Resource created |
| `204` | Successful operation with no response body |
| `400` | Malformed or invalid request |
| `401` | Authentication required or session invalid |
| `403` | Authenticated but not authorised |
| `404` | Resource not found or intentionally undisclosed |
| `409` | Conflict with current state or uniqueness rule |
| `422` | Semantically invalid request, where adopted consistently |
| `429` | Rate limit exceeded |
| `500` | Unexpected server error |

## 23. Endpoint naming baseline

All routes below are relative to `/api/v1`.

### Authentication — current contract (2026-12-31)

| Method | Path |
|---|---|
| POST | `/auth/member/register` |
| POST | `/auth/member/login` |
| POST | `/auth/member/enroll` |
| POST | `/auth/member/recover` |
| POST | `/auth/member/email/request` |
| POST | `/auth/member/email/confirm` |
| POST | `/auth/logout` |
| POST | `/auth/logout-all` |
| POST | `/auth/otp/request` |
| POST | `/auth/otp/verify` |
| POST | `/auth/otp/resend` |

New registration requires a verified email OTP before password creation. OTP verification sets a scoped HttpOnly `wivah_auth_proof` cookie and does not activate an account or create a session. Signup proof expires after ten minutes and is single-use. Registration atomically consumes it and creates a verified member, private draft and `wivah_session`. Returning members sign in with email/password; eligible legacy mobile/password accounts keep access. Passwords use 10–128 NFC-normalized Unicode code points, no character-class rules, common-password screening and Argon2id. Recovery and enrollment use purpose-bound ten-minute proof cookies; recovery revokes all active sessions and queues a security notice. Authenticated email addition requires current-password recheck, CSRF and same-origin checks.

OTP request/verify/resend and proof completion return neutral account-eligibility messages where applicable. Failed OTP attempts share configurable rolling 15-minute budgets of ten per normalized email and fifty per IP; resends do not reset them. Existing five-attempt-per-challenge, 60-second cooldown and email/IP send limits remain. Origin checks apply to anonymous OTP writes; authenticated writes use the existing CSRF and Origin controls.

The local password pilot has a separate [OpenAPI contract](openapi/password-pilot.yaml) for capability detection, password registration and login, session inspection, CSRF, and logout. The password pilot is enabled through local development configuration. Successful signup stores an unverified email or mobile, a salted Argon2id password hash, a private first draft, and a server-side session. It performs no email or SMS delivery. The pilot session is restricted to reading and editing its own private draft, dashboard data, and session lifecycle operations.

The local-only admin review pilot uses a separate contract in [local-admin-pilot.yaml](openapi/local-admin-pilot.yaml). Its `/admin` endpoints require an active admin-scoped session and loopback development access; all writes require same-origin CSRF. `GET /admin/profiles` returns paginated status rows, `GET /admin/profiles/{profileId}` returns a pending submitted revision, `GET /admin/profiles/{profileId}/decisions` returns admin-only decision history, and `POST /admin/profiles/{profileId}/decision` records a decision. The authenticated owner reads their latest status and feedback from `GET /profiles/{profileId}/review-status`. Signed-in member discovery uses `GET /member/profiles/search` and `GET /member/profiles/{profileId}/summary`, which can include approved `REGISTERED_USERS` profiles. The public guest endpoints remain unchanged and exclude those profiles.

The historical OTP route no longer accepts `signupProfile` or creates an account/session. `LOGIN` purpose verification is rejected. The local password pilot remains loopback/configuration restricted and cannot serve hosted signup. See the [versioned member-authentication OpenAPI contract](openapi/member-authentication-v1.0.yaml); the [password-pilot contract](openapi/password-pilot.yaml) is retained as local contract history.

Future OTP must support both email and mobile/SMS with a channel-aware contract. Resend is selected for email. The SMS provider and OTP use cases are pending. Reconfirm the six-digit code, five-minute expiry, cooldown and rate limits before activation.

### Provider webhooks

| Method | Path | Purpose |
|---|---|---|
| POST | `/webhooks/resend` | Verify and process Resend email delivery events |

The Resend webhook endpoint requires the raw request body and valid `svix-id`,
`svix-timestamp`, and `svix-signature` headers. Event IDs are deduplicated in
the database. Provider message IDs and delivery states remain internal.

`POST /internal/email-outbox/sweep` runs a bounded retry sweep and
`GET /internal/email-outbox/status` returns aggregate delivery and heartbeat
metrics. Both require the server-only `EMAIL_OUTBOX_SWEEP_SECRET` bearer value,
return no recipient or message content, and must not be cached. Vercel uses
post-commit `waitUntil` dispatch and no in-process polling; scheduled sweeps
remain disabled until a supported scheduler is approved and configured.

### Users and profiles

| Method | Path |
|---|---|
| GET | `/users/me` |
| PATCH | `/users/me` |
| GET | `/users/me/profiles` |
| POST | `/profiles` |
| GET | `/profiles/:profileId` |
| PATCH | `/profiles/:profileId/draft` |
| POST | `/profiles/:profileId/revisions` |
| POST | `/profiles/:profileId/submit` |
| GET | `/profiles/:profileId/revisions` |
| GET | `/profiles/search` |

Search and profile detail responses must enforce profile visibility and field-level privacy rules on the server.

### Guardian access and consent

| Method | Path |
|---|---|
| POST | `/profiles/:profileId/access-requests` |
| POST | `/profiles/:profileId/access-requests/:requestId/approve` |
| POST | `/profiles/:profileId/access-requests/:requestId/reject` |
| GET | `/profiles/:profileId/access` |
| DELETE | `/profiles/:profileId/access/:accessId` |

Only the profile owner or another explicitly authorised actor may grant or revoke access. Every grant must have a corresponding consent record.

### Photos

| Method | Path |
|---|---|
| GET | `/photos/mine/:profileId` |
| POST | `/photos/mine/:profileId` |
| POST | `/photos/:photoId/confirm` |
| POST | `/photos/mine/:profileId/:photoId` |
| GET | `/photos/owner/:photoId` |
| GET | `/photos/member/:profileId/:photoId/:size` |
| GET | `/public/photos/:profileId/:photoId/:size` |
| GET | `/admin/photos` |
| GET | `/admin/photos/:photoId` |
| POST | `/admin/photos/:photoId` |

MVP policy: JPEG, PNG and WebP; maximum 5 MB per image; maximum 5 photos per profile. Upload and read URLs are short-lived. The bucket remains private. Photo metadata is associated with a profile revision and separate processing/moderation states. The server verifies actual file content and upload ownership; clients cannot set object keys or lifecycle states. Confirmation and durable job enqueue commit together. The PostgreSQL `photo_jobs` table atomically claims work using leases and claim tokens, retries processing up to three failures, and schedules 24-hour incomplete-upload expiration with per-object deletion retries. Processing and moderation behaviour is specified in `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.

Admin photo review endpoints require the `ADMIN` role, record the decision and reviewer in the audit trail, and require a reason for rejection. The approve/reject actions are idempotent only when repeated with the same final decision; conflicting decisions must be rejected or explicitly handled by the service.

### Interests and shortlists

| Method | Path |
|---|---|
| POST | `/interests` |
| GET | `/interests/received` |
| GET | `/interests/sent` |
| POST | `/interests/:interestId/accept` |
| POST | `/interests/:interestId/reject` |
| POST | `/interests/:interestId/withdraw` |
| POST | `/shortlists` |
| DELETE | `/shortlists/:profileId` |
| GET | `/shortlists` |
| GET | `/shortlists/status` |

### Admin moderation

| Method | Path |
|---|---|
| GET | `/admin/approvals` |
| GET | `/admin/approvals/:revisionId` |
| POST | `/admin/approvals/:revisionId/approve` |
| POST | `/admin/approvals/:revisionId/reject` |
| POST | `/admin/approvals/:revisionId/request-changes` |
| POST | `/admin/profiles/:profileId/suspend` |
| POST | `/admin/profiles/:profileId/unpublish` |
| POST | `/admin/profiles/:profileId/restore` |

Rejection, change requests, suspension and restoration require a reason. Decisions must be written to approval history and audit logs.

### Notifications and consent

| Method | Path |
|---|---|
| GET | `/notifications` |
| GET | `/notifications/:notificationId/target` |
| POST | `/notifications/:notificationId/read` |
| POST | `/notifications/read-all` |
| GET | `/consents` |
| POST | `/consents` |
| POST | `/consents/:consentId/withdraw` |

## 24. Authentication, privacy and authorisation

- Use secure, HttpOnly session cookies with Secure in production and appropriate SameSite configuration.
- Apply CSRF protection appropriate to the cookie-based design.
- Validate active account status and role on every protected request.
- Validate profile-level access for every profile operation.
- Enforce `PUBLIC`, `REGISTERED_USERS` and `PRIVATE` visibility server-side.
- Do not expose phone, email, full address or family contact details by default.
- Guardian grants require explicit owner approval and must be revocable.
- Rate-limit login, OTP/resend and interest submission.
- Do not log passwords, OTPs, session secrets or signed URLs.

## 25. OpenAPI and shared types

NestJS DTOs and Swagger/OpenAPI define the API contract. Generate frontend API types/client definitions from the OpenAPI specification where practical. `packages/shared` may contain stable domain-independent shared types, but frontend code must not import Prisma models.

## 26. Workflow transaction requirements

Profile approval must atomically:
1. Verify the revision is pending review.
2. Record reviewer, decision and reason where applicable.
3. Mark the revision approved.
4. Update the profile's `published_revision_id`.
5. Update profile status as appropriate.
6. Persist an outbox event for notifications.

If the transaction fails, the previously published revision remains unchanged.

## 27. Remaining API implementation details

Before endpoint coding, define exact DTO schemas, field constraints, sort/filter allowlists, OTP expiry and retry policy, session expiry/rotation, idempotency for sensitive operations, upload confirmation checks and exact admin permission matrix.


## Profile DTO and validation alignment (proposed)

The profile API is organised around the ten sections in `Wivaah_Profile_Field_Specification_v1.0.md`. Draft save endpoints may accept incomplete data; submit endpoints validate all required and conditional fields on the server. The required submission fields proposed for MVP are `displayName`, `gender`, `dateOfBirth`, `maritalStatus`, `countryCode` and `city`. The server enforces the adult-only rule (18+), enum membership, maximum lengths, array limits, conditional `Other` descriptions and min/max consistency.

Recommended endpoint shape (align names with the existing endpoint inventory before implementation):

- `POST /api/v1/profiles` — create a draft profile.
- `GET /api/v1/profiles/me` — retrieve the caller's authorised profile and draft state.
- `PATCH /api/v1/profiles/me/revisions/current` — save draft section data.
- `POST /api/v1/profiles/me/revisions/current/submit` — validate and submit the revision for review.
- `GET /api/v1/profiles/{profileId}` — return only the viewer-authorised projection of the published revision.

Do not accept `objectKey`, moderation status, processing status, approval status, owner identity or published revision ID as client-controlled fields. Photo upload uses a server-issued upload authorization; completion is verified server-side.

## Response privacy shaping

The API must produce viewer-specific DTOs. Apply the same authorization and field filtering to search cards, profile details, recommendations, shared links, image URLs and any exports. Never serialize the persistence entity directly. Public responses must not include date of birth, email, phone, exact address, family contact details, partner preferences, guardian records or consent records. Registered-user responses still omit contact information by default. Contact details require a separate authorised and auditable sharing flow.

A shared profile URL is only a locator; it does not grant access. `PRIVATE` profiles are not discoverable. `REGISTERED_USERS` requires an authenticated eligible account. `PUBLIC` exposes only the approved public projection and approved photos explicitly enabled for public preview.

**Decision status:** Approved profile-field enums, optionality and validation rules are specified in the Profile Field Specification and its approved-decision section. Finalise the exact catalogue provider and field-visibility policy before production OpenAPI generation and migrations.



## Approved profile-field API decisions — 12 December 2026

The profile DTOs and OpenAPI schema must implement these approved rules:

- Accept the gender enum `WOMAN`, `MAN`, `NON_BINARY`, `SELF_DESCRIBED`, `PREFER_NOT_TO_SAY`; `genderDescription` is required only for `SELF_DESCRIBED`.
- Accept marital status `NEVER_MARRIED`, `DIVORCED`, `WIDOWED`, `SEPARATED`, `OTHER`; the corresponding description is required for `OTHER`.
- Religion/community, education, career and family fields are optional and may be omitted from draft and submission payloads.
- Income is an optional band, not an exact numeric salary. Initial India bands are below 3 LPA, 3–5, 5–10, 10–20, 20–30, 30–50, 50 LPA+, and `PREFER_NOT_TO_SAY`. `incomeCurrency` is `INR` in the initial MVP (ISO 4217 representation).
- Location payloads use country/state/city catalogue identifiers where available; country code uses ISO 3166-1 alpha-2. The selected catalogue source is a configuration decision still pending.
- Mother tongue accepts multiple language IDs; at most one can be marked primary. Reject duplicate language IDs and multiple primary selections.
- Photo upload is not required to create or submit a profile. The publish/approval workflow must prevent public discoverability until at least one photo is approved for the published revision.
- Profile DTOs contain `displayName`; do not add a legal-name field to the matrimonial profile API in the MVP. Account registration name remains separate.

The privacy projection remains independently enforced. API DTO acceptance does not grant read access to any field.

## Approved privacy API decisions — 12 December 2026

The authoritative MVP matrix is `../06-privacy/Wivaah_Privacy_Matrix_v1.2.md`. API responses must apply profile presets and section-level overrides server-side. Public profile projections may include gender and marital status. Religion/community, family and lifestyle require owner opt-in for registered-user visibility and are not public. Public education/career fields are limited to highest qualification and broad profession/industry. Photo public-preview delivery requires per-photo opt-in plus moderation approval and returns only a derived preview through a short-lived authorized URL. Standard moderator DTOs expose calculated age and age-eligibility result, never exact DOB. Apply the same rules to search, profile details, recommendations, shared links, exports and photo endpoints.

## Historical registration and OTP contact rule — superseded 2026-12-17

The former contract required email OTP and prohibited mobile login. The interim contract now accepts either email or mobile plus password, sends no OTP, and leaves contacts unverified. See the interim Authentication section under Endpoint naming baseline. Future OTP delivery must support both email and mobile/SMS; channel-specific DTOs and provider behavior remain to be specified before implementation.


## Authentication API decisions — interim password flow (2026-12-17)

Registration and login use an email or normalized mobile identifier plus password; no OTP is sent in the interim. Require adaptive password hashing, generic authentication/duplicate responses, rate limiting, HttpOnly server-side sessions and CSRF protection. Contacts remain unverified and cannot be used for password recovery. Future OTP must support email and mobile/SMS. Resend remains selected for email; SMS provider and OTP use cases remain pending. See `07-authentication/Authentication_Session_Specification_v1.0.md`.


## Approved decision — Admin role model (2026-12-12)

Admin endpoints in the MVP require the `ADMIN` role and backend-enforced authorization. Do not expose separate Super Admin or Support Admin role checks or APIs. Sensitive actions must be authenticated, authorised, reasoned where applicable, and audit logged. Admin MFA is mandatory.



## Approved decision — Profile discovery approach (2026-12-13)

Wivaah MVP will provide **both manual search and preference-based recommendations**:

- **Manual discovery:** users can browse/search eligible profiles using filters they choose at search time.
- **Recommended matches:** the platform can present eligible profiles based on the partner preferences saved in the user's profile.
- These are two complementary discovery experiences, not mutually exclusive modes.
- All results must respect profile approval/publication status, field-level privacy rules, visibility settings, access permissions and user/account status.
- Search and recommendation responses must use privacy-safe response projections; the frontend must not receive hidden fields and merely conceal them in the UI.

**Scope boundary:** the high-level product choice is approved. Exact filters, filter combinations, ranking/scoring, recommendation refresh cadence, exclusions, pagination/sorting and any paid/boosted placement rules are not yet approved and must be specified before implementation. No AI/ML matching is implied by this decision.


## Approved decision — Search filters, location and sorting (2026-12-13)

The following manual-search behaviours are approved for the Wivaah MVP:

- **Multi-select filters:** where a filter represents a catalogue or set of values (for example religion, community, education, profession, marital status, mother tongue, diet or employment status), users may select multiple values. Within one filter, selected values use OR semantics; different filter categories combine using AND semantics. Range filters such as age and height use minimum/maximum bounds.
- **Hierarchical location:** location selection follows **Country → State → City**. State choices depend on the selected country, and city choices depend on the selected state. Country is the top-level location. The initial India release should use the supported country/state/city reference catalogue; location identifiers, not display labels, are used in API/database relationships.
- **Sorting:** the MVP offers **Recommended**, **Recently Joined**, **Age: Low to High**, and **Age: High to Low**. Recommended is the default sort for the recommendation experience; manual search may use the user's selected sort, with a documented deterministic tie-breaker.
- **Filter scope:** basic filters include age range, gender, country/state/city and marital status. Additional structured filters include religion, community, mother tongue, height range, education, profession/employment status and optional advanced filters such as income, lifestyle and family attributes, subject to the approved profile fields and privacy rules.
- **Eligibility and privacy:** all search modes return only profiles eligible for discovery. The backend enforces approval/publication state, visibility, section privacy, authentication/access rules and photo visibility. Search must not reveal private profile fields.
- **No ranking algorithm is approved by this decision:** the Recommended sort and automatic recommendation experience still require a separate, explicit ranking/matching specification. Until then, do not invent compatibility scores, AI/ML ranking, paid boosts or hidden prioritisation.



## Approved decision — Matching API behaviour (2026-12-13)

The recommendation endpoint returns eligible published profiles ranked using the user's saved partner preferences. Each preference criterion supports an explicit `MANDATORY` or `FLEXIBLE` mode. Mandatory criteria are applied as hard eligibility filters; flexible criteria contribute to the weighted score.

The initial score weights are: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, and height 5. Return a match percentage based on preference alignment and, where useful, a concise explanation of matched criteria. Do not describe the percentage as probability of relationship success.

A small freshness bonus may be used as a configurable ranking adjustment after hard filters; it must not override mandatory preferences. Exact bonus magnitude is a configuration/calibration detail, not yet fixed. Incomplete approved profiles may be returned with a lower confidence/quality treatment; absent data must not be counted as a match.

For the recommendation feed, exclude profiles viewed by the requesting user within the preceding 30 days. This suppression applies only to automatic recommendations, not explicit manual search. All endpoints must enforce publication, visibility, consent and authorization checks server-side.


## Approved MVP decision: Recommendation behaviour v1.0

**Status:** APPROVED

The Wivaah MVP recommendation engine uses the previously approved weighted compatibility categories and applies these operational rules:

- Calculate a normalised weighted score out of 100.
- Exclude a candidate if they fail any preference the searching user has explicitly marked as mandatory.
- Treat missing candidate data as unknown, not as a mismatch. Omit unavailable criteria from the score denominator and renormalise the remaining applicable weights.
- Apply a freshness bonus of up to 3 points after the base compatibility score; cap the final displayed score at 100.
- Show the top three matching reasons alongside the score. Reasons must be based only on known, matching data and must not reveal private fields.
- Recalculate recommendations when the user's profile or partner preferences change, and run a scheduled nightly refresh.
- Cache recommendation results for 15 minutes. Invalidate affected cached results when relevant profile or preference data changes.
- The score communicates alignment with stated preferences. It must not be described as a prediction of relationship or marriage success.

The previously approved category weights remain: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, and height 5 (total 100).

### Private partner preference settings

Authenticated owners may read and replace private preference settings using `GET` and `PUT /api/v1/profiles/{profileId}/partner-preferences`. The PUT body contains `version`, `values`, and `modes`; each populated criterion must have a `REQUIRED` or `PREFERRED` mode. The server derives ownership from the session, applies the session CSRF and same-origin checks, and returns `Cache-Control: private, no-store`. A stale version returns 409. Existing height bounds are migrated as values without assigning a mode and do not affect matching until the owner selects one. Settings do not belong to a profile revision and do not change review status.

Supported value keys are `age`, `location`, `religionCommunity`, `education`, `profession`, `motherTongue`, `lifestyle`, `familyPreferences`, and `height`. The API rejects unknown keys and modes without a corresponding populated value. Detailed per-category value validation is applied by the matching implementation before recommendations are enabled.

Signed-in members may request `GET /api/v1/member/recommendations?page=1&pageSize=20` for a stable, bounded page of recommendations. The service rechecks active accounts, approved published profiles, saved settings, both directions of Required preferences, current profile and section access, shortlist entries, active interests, and 30-day view suppression on every request. Ranking uses the approved nine weights, omits inaccessible or missing comparisons, and returns only the existing member-safe profile summary with bounded preference-alignment details. Responses use `Cache-Control: private, no-store`; no settings, reverse requirements, exact birth dates, or exclusion diagnostics are returned.

Successful authenticated opens of `GET /api/v1/member/profiles/{profileId}/summary` update the viewer-profile/candidate view timestamp. Other routes such as owner previews do not record a recommendation view. Entries at or before the 30-day cutoff are deleted as recommendations are read; manual discovery and saved lists do not consult this history.

Implementation notes: the exact mathematical curve within each category, the freshness decay schedule, tie-breaking order, and cache invalidation key strategy are engineering details to be specified and tested during implementation. They must preserve the approved behaviours above. A missing value must never be silently converted into a negative match.


## Revision note — 2026-12-13

This document is updated to include the approved Recommendation Behaviour v1.0 rules. See `../09-discovery/Recommendation_Behaviour_Specification_v1.0.md` for the authoritative operational specification.


## API decision history — email-only OTP (2026-12-13; superseded for interim flow on 2026-12-17)

- The historical email-only OTP contract is superseded for the interim signup/login flow by identifier-plus-password authentication.
- The future OTP requirement now includes both email and mobile/SMS; do not enable mobile delivery until an SMS provider and India DLT requirements are approved.
- Delivery status and provider message identifiers are internal; public API responses must not expose provider secrets or unnecessary provider internals.
- Resend webhook endpoint must verify the provider signature, deduplicate event IDs, tolerate out-of-order events and update internal delivery state.
- Delivery failures must not activate accounts. Return a neutral retryable response without disclosing provider internals; apply existing OTP cooldown and rate limits.
- Keep an adapter per delivery channel so provider-specific work does not own OTP generation or validation.

Migration compatibility
-----------------------

Deploy the preference migration with draft writers paused. It imports the latest revision's nonempty height bounds into values.height with empty modes. Existing revisions stay readable. Rehearse with the isolated partner-preferences test. Use the adjacent rollback.sql only before new writes. After writes, disable the new endpoints and retain the tables until newer settings are reconciled with legacy clients.

The owner draft accepts the optional structured facts listed in UpdateProfileDraft. Mother tongues use distinct codes with at most one primary. Religion and community must form a valid pair. The current local pilot uses a limited reference list in `apps/api/src/profiles/matching-fields.ts`. Production catalogue curation remains pending. Draft corrections copy these facts into the next revision. Moderators can inspect them in the pending detail view. Partner settings stay outside moderation. `registeredSections` replaces the opted-in set for religion/community, family and lifestyle on explicit edits. Omission preserves visibility and an empty array restores private access for those sections.

Once PUT succeeds, the private settings record takes precedence even after clearing. Legacy draft height fields can update inactive imported bounds until the first independent replacement. Legacy writes carry no matching mode.
