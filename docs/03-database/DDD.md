# Wivaah — Database Design Document (DDD)

**Document version:** 2.0
**Database:** PostgreSQL  
**ORM:** Prisma  
**Status:** Updated working baseline; verify against original PDF before production database PDF

> Reconstructed from project decisions available in the conversation. This is not a verbatim conversion of the original PDF or a complete executable schema.

## 1. Purpose

Define the logical data model, relationships, lifecycle states, constraints and indexing principles for Wivaah.

## 2. Database design principles

- PostgreSQL is the system of record.
- Use foreign keys and transactions for relational integrity.
- Keep frequently filtered/searchable attributes in typed columns.
- Use JSONB only for flexible attributes that do not need frequent relational filtering.
- Store image bytes in private Cloudflare R2; store metadata and object keys in PostgreSQL.
- Keep profile revisions separate so pending edits cannot overwrite published data.
- Enforce authorization in the backend; database constraints provide additional integrity.

## 3. Main entities

| Entity / table | Purpose |
|---|---|
| `users` | Login identity and account information |
| `roles` | Role definitions |
| `user_roles` | User-to-role assignments |
| `sessions` | Active login sessions |
| `otp_challenges` | Purpose-bound, expiring OTP verification challenges |
| `email_deliveries` | Resend email outbox and delivery lifecycle tracking |
| `email_webhook_events` | Idempotency records for provider delivery webhooks |
| `profiles` | Stable profile identity and lifecycle |
| `profile_access` | User access to a profile |
| `profile_revisions` | Versioned profile content |
| `profile_photos` | Photo metadata associated with revisions |
| `approval_history` | Admin moderation decisions |
| `consent_records` | Consent and revocation records |
| `interests` | Interest exchange between profiles |
| `shortlists` | Private member-to-public-profile saves; one row per account and target |
| `notifications` | User notification records |
| `audit_logs` | Sensitive and administrative activity |

## 4. Entity relationship overview

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    USERS ||--o{ SESSIONS : owns
    USERS ||--o{ PROFILE_ACCESS : receives
    PROFILES ||--o{ PROFILE_ACCESS : grants
    PROFILES ||--o{ PROFILE_REVISIONS : contains
    PROFILES ||--o| PROFILE_REVISIONS : publishes
    PROFILE_REVISIONS ||--o{ PROFILE_PHOTOS : contains
    PROFILE_REVISIONS ||--o{ APPROVAL_HISTORY : reviewed
    PROFILES ||--o{ CONSENT_RECORDS : records
    USERS ||--o{ CONSENT_RECORDS : gives
    PROFILES ||--o{ INTERESTS : sends_or_receives
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : performs
```

## 5. Table responsibilities and key fields

The following is a logical outline. Exact column types, nullability, naming and migration details must be confirmed in the implementation schema.

### Implemented Prisma profile foundation — 15 December 2026

- `profiles` stores the creator, lifecycle status, profile visibility, and the pointer to the currently published revision. New profiles default to `DRAFT` and `PRIVATE` so they cannot become discoverable by default.
- `profile_revisions` stores a unique revision number per profile, its moderation status, and typed basic/search fields: display name, gender, date of birth, height, marital status, headline/about text, country/state/city, highest qualification, and profession. Draft fields remain nullable; submission validation must enforce required fields.
- `local_mock_profile_drafts` stores only fictional local preview data in JSONB. It is not related to a user/profile, and its API is disabled outside explicitly enabled local development. Real member profile sections must use typed/reviewed profile schema rather than this mock table.
- The published-revision foreign key is composite and binds the selected revision to the same profile. Publishing an approved revision and updating the pointer must happen transactionally.
- `profile_section_visibilities` stores controlled per-section visibility overrides, unique per profile and section. Missing override rows use the approved section defaults in the privacy matrix.
- Approval timestamps are stored on revision records. A full append-only `approval_history` table and moderation workflow are separate follow-up work; do not treat the current status fields as a replacement for the audit trail.

These models are defined in `apps/api/prisma/schema.prisma` and introduced by migration `20261215150000_profile_revision_visibility`.

The first member draft API uses `profiles.created_by_user_id` to authorize the account that created a private draft. `profile_access` grants for guardians/editors and owner-transfer workflows are not yet represented in the Prisma schema; add them before implementing shared profile management.

### Local password signup migration

Migration `20261217160000_local_password_auth` permits a user to have an email or a mobile number, adds a password hash and mobile verification timestamp, and tags sessions by authentication method. Existing sessions default to `EMAIL_OTP`, and password sessions use `PASSWORD_PILOT`. A server-side password signup saves the user, member role, private profile revision, and session in one transaction.

The migration preserves existing identifiers and verification dates. Before applying, check for existing emails that share a `lower(btrim(email))` value. If any do, stop the migration and reconcile account ownership before retrying. A unique index reserves the normalized email across existing and newly created users. Mobile numbers are stored in E.164 and are unique when present. The database requires at least one contact identifier.

`password_auth_attempts` stores keyed digests of the submitted identifier and client IP, with the operation and attempt time. Expired rows are removed as new attempts are recorded. To roll the pilot back locally, disable `LOCAL_PASSWORD_AUTH_ENABLED` and keep the schema and account data. Re-enable it to use the stored password accounts again.

### Verified member authentication migration — 2026-12-31

Migration `20261231150000_member_auth_proofs` adds the `PASSWORD` session method, enrollment/email-change OTP purposes, password-operation values, per-user and per-session credential versions, hashed single-use authentication proofs and keyed cross-challenge OTP failure rows. Signup, enrollment, recovery and email-change proofs expire after ten minutes. Failed-verification rows use keyed email/IP digests and have window lookup indexes. Existing user IDs, password hashes, roles, profile drafts, consent and existing session methods are preserved. Password recovery increments the credential version, revokes active sessions and queues a password-change notice through the encrypted email outbox.

### Inspecting local database records

For local development, use Prisma Studio rather than the Docker Desktop Images
screen to browse table rows. From the repository root, run:

```sh
npm run db:studio --workspace=@wivah/api -- --port 5555 --browser none
```

Open <http://localhost:5555>. The Studio model names map to the PostgreSQL
tables as follows: `Profile` → `profiles`, `ProfileRevision` →
`profile_revisions`, and `ProfileSectionVisibility` →
`profile_section_visibilities`, and `Shortlist` → `shortlists`. See the README for [finding an account and its profiles in Studio](../../README.md#find-an-account-and-its-profiles) or [checking an account with psql](../../README.md#check-a-local-account-from-the-postgresql-terminal).

### `users`

Stores account identity and lifecycle.

Likely fields:
- `id`
- `email` and/or `phone`
- `password_hash`
- `status`
- verification timestamps
- created/updated timestamps

### `roles`

Stores role names such as Bride, Groom, Parent/Guardian, Admin and Super Admin.

### `user_roles`

Joins users to roles. Enforce uniqueness for each `(user_id, role_id)` pair.

### `sessions`

Stores server-side session records, expiry and revocation metadata. Never store raw reusable credentials in logs.

### `otp_challenges`

Stores future email/SMS, purpose-bound OTP challenges. Persist the normalized
destination, channel, optional user reference, purpose, keyed verifier hash,
expiry, attempt limit and count, lifecycle timestamps, and request IP used for
rolling-window rate limits. Never store the plaintext OTP. Do not enable mobile
OTP until an SMS provider and India DLT requirements are approved. The request
IP is sensitive metadata; its retention period remains subject to the general
retention decision.

### `email_deliveries`

Stores one logical Resend delivery per OTP challenge or account security notice, including an idempotency
key, provider message ID, delivery state, retry counters/schedule, error
category, and lifecycle timestamps. If the worker needs to retry an email after
a process restart, its payload must be encrypted by the application before it
is persisted in `encryptedPayload`; the encryption key stays outside the
database and is versioned with `payloadKeyVersion`. Never store OTP content in
plaintext or delivery logs.

`challenge_id` is nullable for non-OTP security messages, such as the password-reset notice. `SENDING` is an internal outbox-worker claim state. `SUPPRESSED` marks a
deliberately non-deliverable record used to keep OTP request responses neutral;
neither state represents provider delivery.

### `email_webhook_events`

Stores provider event IDs and minimal event metadata so duplicate Resend
webhooks can be rejected idempotently. Verify webhook signatures before
accepting events. Persist only event data needed to associate the provider
message with its delivery and update its state.

### `profiles`

Stores stable profile identity and lifecycle information, including:
- `id`
- profile owner/creator references as designed
- profile status
- visibility
- `published_revision_id`
- timestamps

The `published_revision_id` points to the exact approved revision currently visible to eligible viewers.

### `profile_access`

Maps users to profiles and stores access type and status.

Access types:
- `OWNER`
- `GUARDIAN`
- `EDITOR`
- `VIEWER`

Statuses:
- `PENDING`
- `ACTIVE`
- `REVOKED`

Enforce uniqueness for the intended user/profile access relationship.

### `profile_revisions`

Stores versioned profile data.

Likely fields:
- `id`
- `profile_id`
- revision number
- revision status
- structured searchable fields such as gender, date of birth, city, education level and profession
- flexible profile attributes where appropriate
- created/submitted/reviewed timestamps

Enforce uniqueness for `(profile_id, revision_number)`.

### `profile_photos`

Stores photo metadata, object key, revision association, processing state, moderation status, display order and moderation decision metadata. Photo bytes remain in private R2 storage. MVP processing states: `UPLOADING`, `PROCESSING`, `READY`, `FAILED`, `EXPIRED`; moderation states: `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `REMOVED`. Keep processing and moderation as separate fields. Store rejection reason, reviewer and review timestamp where applicable. See `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.

### `approval_history`

Stores moderation history, including revision, administrator, decision, reason/comments and timestamp.

### `consent_records`

Stores who gave consent, for which profile/access purpose, the consent status, timestamps and withdrawal information.

Consent statuses:
- `PENDING`
- `GRANTED`
- `WITHDRAWN`
- `REJECTED`

### `interests`

Stores sender and recipient profile references, status and timestamps.

Interest statuses:
- `PENDING`
- `ACCEPTED`
- `REJECTED`
- `WITHDRAWN`

Prevent duplicate active interests for the same pair in either direction. The exact constraint/index strategy should be validated against the chosen status-transition rules.

### `notifications`

Stores recipient, registered event type, stable source key, recipient profile reference, optional review revision or interest reference, occurrence time and read time. A unique recipient/type/source key prevents duplicate projections. Profile review notifications contain no reviewer reason, contact value, reviewer identity or profile snapshot. Interest notices use the interest UUID as their stable source key and keep the related interest nullable with `ON DELETE SET NULL`, so generic notice history can outlive its interest row. A database target-shape check keeps review notices paired with profile/revision and interest notices paired with recipient profile and no revision. The `notification_recovery_state` row records review-history activation; `interest_notification_recovery_state` independently records interest-event activation.

The recipient and descending event time plus UUID support keyset paging. The unread index adds the read timestamp after the recipient. Both indexes can scan backwards. Retain read timestamps across retries, sign-in and new revisions. A bulk read updates only rows visible at the statement snapshot. A current review target requires a matching owner and latest revision. Interest targets recheck current participant role and counterpart visibility. Superseded review history points to current status. Suspended and archived profiles prevent review target resolution. Each recovery path materializes at most 50 missing events per refresh and checks one more to signal pending work; interest recovery starts from the authenticated owner's profiles and uses the existing directional interest indexes.

### `audit_logs`

Stores actor, action, target, timestamp and appropriate metadata for security-sensitive or administrative actions. Avoid secrets and unnecessary personal data.

## 6. Lifecycle values

### User status

- `PENDING_VERIFICATION`
- `ACTIVE`
- `SUSPENDED`
- `DELETED`

In the interim password flow, successful registration sets the account to `ACTIVE`; email/mobile verification state is independent. `PENDING_VERIFICATION` must not mean merely that a contact is unverified. The current Prisma schema still requires email and lacks the password/contact fields for this interim design; update it through a reviewed migration before implementation.

### Profile status

- `DRAFT`
- `PENDING_APPROVAL`
- `APPROVED`
- `REJECTED`
- `CHANGES_REQUESTED`
- `SUSPENDED`
- `ARCHIVED`

### Revision status

- `DRAFT`
- `PENDING_APPROVAL`
- `APPROVED`
- `REJECTED`
- `CHANGES_REQUESTED`

### Visibility

- `PUBLIC`
- `REGISTERED_USERS`
- `PRIVATE`

## 7. Revision and publication transaction

When an approved profile is edited:

1. Create a new revision with the next revision number.
2. Keep the current `published_revision_id` unchanged.
3. Submit the new revision for moderation.
4. On approval, use a transaction to mark the revision approved, write approval history, and update `profiles.published_revision_id`.
5. Ensure search reads only the published revision and checks profile status and visibility.

The previous published revision remains available while a new revision is pending, unless the profile is independently suspended or unpublished.

## 8. Constraints and indexes

Recommended integrity rules to implement and test:

- Unique email/phone where present and applicable.
- Unique `(user_id, role_id)` in `user_roles`.
- Unique `(profile_id, user_id)` or the chosen equivalent in `profile_access`.
- Unique `(profile_id, revision_number)` in `profile_revisions`.
- Foreign keys for all relationships.
- Check constraints for valid values and sensible date/range rules.
- Prevent duplicate active interests for the same profile pair, including reverse direction.
- Index foreign keys used in joins.
- Index profile status, visibility and frequently filtered published-revision fields.
- Index moderation queues by status and submission time.
- Index interest recipient/sender and status.
- Index sessions by user and expiry.

Exact indexes should be validated with query plans and representative data.

## 9. Search data strategy

Frequently filtered fields should be typed columns, including:
- gender
- date of birth
- city
- education level
- profession

Use JSONB for flexible attributes that are not central to filtering or joins. Search must operate on eligible published profile revisions only.

## 10. Photo data strategy

- Store binary photo data in a private R2 bucket.
- Store object keys and metadata in `profile_photos`.
- Associate photos with a profile revision.
- Do not make pending/unapproved revision photos discoverable.
- Use short-lived signed URLs after authorization.

## 11. Migration and transaction strategy

- Use Prisma migrations checked into source control.
- Review migrations before applying them to production.
- Use database transactions for multi-record approval and publication changes.
- Back up the database before risky production migrations.
- Test migrations and restoration in a non-production environment.

## 12. Open design items

- Final mandatory profile fields and types.
- Whether profile content is fully relational or partly JSONB.
- Exact deletion/anonymisation and retention policy.
- Whether interests are profile-to-profile or user-to-profile.
- Detailed photo moderation and processing states.
- Final uniqueness strategy for email and phone when optional.
- Exact audit-log retention and access policy.

## 13. Related documents

- `../01-product/PRD.md`
- `../02-architecture/SDAD.md`
- `../04-api/ADD.md`

---

# Approved MVP database decisions — v1.1

**Decision status:** Approved working baseline on 12 December 2026.

## 14. Profile form data domains

The profile revision model must represent the ten approved form sections:

1. Basic Information.
2. Religion & Community.
3. Location.
4. Education.
5. Career.
6. Family Details.
7. Lifestyle.
8. Partner Preferences.
9. About Me.
10. Photos.

Use typed relational columns for fields that are frequently filtered, sorted, validated or indexed (for example gender, date of birth, city, education level and profession). JSONB may be used for flexible, infrequently filtered attributes, with a documented schema and backend validation. The final field-level schema must be specified before the first production migration.

## 15. Privacy representation

Store profile-level visibility as one of:
- `PUBLIC`
- `REGISTERED_USERS`
- `PRIVATE`

Do not assume profile-level visibility alone is sufficient to protect sensitive fields. API response shaping and authorization must also enforce field-level rules. Phone, email, full address and family contact details are not exposed by default. If contact sharing is introduced, model it as a separately authorised and auditable operation.

## 16. Registration, password and contact data

The interim account must have at least one normalized identifier: email or
mobile. Both may be present, each must be unique when non-null, and either may
be added later. Store an adaptive password hash for password registration/login.
Track email and mobile verification states independently; neither contact is
verified by password signup. Do not use unverified contacts for password
recovery. The current schema's required-email/no-password assumptions must be
changed through a reviewed Prisma migration before implementing this flow.

OTP challenge and delivery data remain future requirements for both email and
mobile/SMS. Keep the destination and channel explicit, store only a protected
OTP verifier, and enforce expiry/retry/resend limits when that capability is
implemented. Never store plaintext OTP values.

## 17. Guardian consent and access records

`profile_access` must record the profile, user, access type, status, grantor/approver, timestamps and revocation details as appropriate.

`consent_records` must record:
- The profile and user concerned.
- The action/purpose for which consent is given.
- Consent status (`PENDING`, `GRANTED`, `WITHDRAWN`, `REJECTED`).
- Who recorded/approved the decision.
- Created, granted and withdrawn timestamps.
- A reference to the associated access request/grant where applicable.

Access types remain `OWNER`, `GUARDIAN`, `EDITOR` and `VIEWER`. Enforce access rules in the backend and retain revocation history for auditability.

## 18. Photo metadata and lifecycle

`profile_photos` should include, at minimum, profile/revision association, private R2 object key, media type, file size, display order, moderation/processing state and timestamps. MVP accepted formats are JPEG, PNG and WebP; maximum 5 MB per image and 5 photos per profile. Users may reorder photos. Only photos cleared for the approved published revision may be displayed. Abandoned temporary uploads must be eligible for scheduled cleanup after a configured retention period.

## 19. Interest integrity

Interests are between profile identities. The database and application must prevent duplicate active interests for the same unordered profile pair, including reverse-direction duplicates. Implement this using a canonical pair representation or another constraint strategy compatible with the chosen lifecycle states. Validate the approach with concurrency tests.

## 20. Operational database decisions

- PostgreSQL on Neon for the initial release.
- Prisma migrations committed to source control.
- Automated backups enabled according to the selected service plan.
- Restoration procedure documented and tested.
- Approval/publication changes performed transactionally.
- A PostgreSQL outbox/job table supports retryable notifications and background work in the MVP.

## 21. Schema decisions still to detail

Before writing the first production migration, finalise exact SQL/Prisma types, nullability, defaults, field-level validation, OTP record shape, photo moderation states, audit metadata policy, retention periods and the canonical unordered-interest uniqueness strategy.


## Profile revision field model (proposed alignment)

Profile attributes belong to `profile_revisions`, not to a mutable published profile row. `profiles.published_revision_id` identifies the exact approved revision served to eligible viewers. A draft or pending revision must never overwrite the published revision.

The proposed ten-section field contract is defined in `Wivaah_Profile_Field_Specification_v1.0.md`. Model filterable values as typed columns or lookup/reference relations rather than opaque free-form JSON where practical. Suggested logical groups include:

- Basic: `display_name`, `gender`, `gender_description`, `date_of_birth`, `height_cm`, `marital_status`, `headline`, `about_me`.
- Religion/community: `religion_id`, `community_id`, `sub_community`, `mother_tongue_id`; languages via a revision-to-language relation.
- Location: `country_code`, `state_id` or validated state text, `city_id` or validated city text, relocation preference and preferred-location relation.
- Education/career: qualification and profession references where catalogues exist; additional education as child rows; income range plus ISO currency code only.
- Family/lifestyle/preferences: typed enums and child relations for repeated values; avoid storing relatives' contact details.
- Photos: `profile_revision_photos` metadata rows with private R2 object key, MIME type, size, order, primary flag, moderation status and processing status. Image bytes are not stored in PostgreSQL.

Use database constraints for unique display order per revision, valid enum values, foreign keys, and at most one primary approved photo per revision (a partial unique index may be appropriate). Validate age and cross-field rules in the service layer as well as with suitable database constraints where possible. The exact physical schema and Prisma models remain subject to confirmation of proposed fields/enums.

## Privacy and data access implications

Privacy is not represented by a single profile-level flag alone. The approved projection must be applied consistently to every read path. Store profile visibility (`PUBLIC`, `REGISTERED_USERS`, `PRIVATE`) and, if field-level toggles are supported, store explicit owner-selected visibility settings against a controlled field/section key. Sensitive values such as date of birth, contact details, exact address, family contact details and partner preferences must not appear in public or ordinary registered-user DTOs. Contact sharing is a separate consent/authorization workflow.



## Approved profile-field data decisions — 12 December 2026

The following product decisions are approved and must be reflected in Prisma models and migrations:

- Gender enum: `WOMAN`, `MAN`, `NON_BINARY`, `SELF_DESCRIBED`, `PREFER_NOT_TO_SAY`.
- Marital status enum: `NEVER_MARRIED`, `DIVORCED`, `WIDOWED`, `SEPARATED`, `OTHER`.
- Religion/community, education, career and family attributes are nullable/optional.
- Annual income is an optional configurable band, never an exact salary. Initial India bands: below 3 LPA, 3–5, 5–10, 10–20, 20–30, 30–50, 50 LPA+, and prefer-not-to-say. Currency is `INR` initially, stored as ISO 4217 code.
- Country/state/city use master-data tables or stable catalogue references; country code follows ISO 3166-1 alpha-2. India-only source direction and refresh governance are approved in `../10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`; production access/reuse verification remains open.
- Mother tongue is a many-to-many or equivalent structured relation to language records, with at most one primary language per profile revision.
- Profile revisions may be submitted without photos. Public discoverability requires at least one approved photo attached to the published revision. Enforce this in the publication/approval transaction or publication eligibility service.
- The matrimonial profile stores `display_name`; no separate legal-name column is required in the MVP. Registration/account name is separate from profile display name.

These decisions do not finalise field-level privacy. Do not infer public visibility from field existence or profile-level `PUBLIC` status; enforce the approved privacy projection when that matrix is finalised.

## Approved privacy data decisions — 12 December 2026

The authoritative MVP rules are in `../06-privacy/Wivaah_Privacy_Matrix_v1.2.md`. Persist a profile-level visibility preset and controlled section-level overrides. Persist a per-photo public-preview opt-in independently from moderation status. Keep DOB in the protected profile data needed for server-side age calculation, but do not include it in standard moderator/read DTOs; provide calculated age and age-eligibility outcome. Public education/career projections are limited to highest qualification and broad profession/industry. Do not expose institution, graduation year, employer, income or detailed work location publicly.

## Authentication data decision — contact methods

A user may register with an email address or a mobile number; both are not mandatory. Model contact methods so either can be present and independently verified. Enforce uniqueness for each non-null email/mobile value and record verification status and timestamps. Do not assume both contact columns are populated. The user may add and verify the alternate method later. Exact schema shape and OTP challenge/session fields are finalised in the Authentication Specification.


## Authentication data decisions — approved 2026-12-12

Model server-side sessions with a hashed session identifier, user/device metadata, last-seen time, idle expiry, absolute expiry and revocation timestamp. Support multiple sessions per user. Store adaptive password hashes; never store plaintext passwords or raw reusable session secrets. When future OTP delivery is enabled, model purpose-bound expiring challenges, delivery/outbox states and audit events for throttling, recovery and contact changes. See `07-authentication/Authentication_Session_Specification_v1.0.md`.


## Approved decision — Admin role model (2026-12-12)

The MVP administrative role set contains only `ADMIN`; `SUPER_ADMIN` and `SUPPORT_ADMIN` are not part of the initial schema/seed data. Keep role assignment extensible so additional roles can be introduced through a later, versioned decision. Record administrator actions in the audit log.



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



## Approved decision — Matching data model implications (2026-12-13)

Persist partner-preference criteria with an explicit per-criterion mode, such as `MANDATORY` or `FLEXIBLE`, for each supported preference. Do not infer mandatory status from whether a value is populated. Keep preference values typed and aligned with profile/catalogue identifiers.

The recommendation implementation needs a reliable record of profile views by viewer and viewed profile with timestamp, so it can suppress repeat recommendations for 30 days. This view history is distinct from shortlist, interest and block records. Apply retention and access controls to view history; do not expose private viewer activity contrary to product privacy rules.

The weighted score is computed from available preference criteria using the approved weights: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, height 5. The score is derived data; avoid storing a permanent score as authoritative profile data. If cached, it must be invalidated when either profile data or preferences change. A small freshness bonus remains configurable and is not a fixed schema enum.

Incomplete approved profiles remain potentially eligible but must receive a lower confidence/quality treatment. Missing values must be represented distinctly from a mismatch. Exact scoring treatment for missing values should be deterministic and documented in implementation tests.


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

Implementation notes: the exact mathematical curve within each category, the freshness decay schedule, tie-breaking order, and cache invalidation key strategy are engineering details to be specified and tested during implementation. They must preserve the approved behaviours above. A missing value must never be silently converted into a negative match.


## Revision note — 2026-12-13

This document is updated to include the approved Recommendation Behaviour v1.0 rules. See `../09-discovery/Recommendation_Behaviour_Specification_v1.0.md` for the authoritative operational specification.

## Approved decision — India-only reference-data model (2026-12-13)

Reference entities use immutable Wivaah IDs and separately stored external source identifiers. Location rows support parent-child hierarchy and administrative level/type for India → State/UT → District → Sub-district → Locality. PIN code is separate and must not be used as a unique locality key. Religion, community, education, profession and language use canonical catalogue IDs; community, education and profession support optional parent-child relationships. Deactivated values remain readable for historical profiles and are not hard-deleted when referenced. Exact physical table names and indexes are to be finalised in implementation design. See `../10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`.


## Historical database decision — email-only OTP (2026-12-13; superseded for interim flow)

The previous required-email/passwordless schema decision is superseded by the
2026-12-17 interim password flow. Accounts need at least one normalized,
unique email/mobile identifier plus an adaptive password hash; contact
verification is independent and remains false until future OTP verification.
Future OTP delivery records must support email and SMS channels. Resend remains
selected for email; SMS provider and related operations remain open. Preserve
idempotent outbox/webhook handling and never store plaintext OTPs or provider
secrets. Retention remains subject to the separate data-retention decision.
