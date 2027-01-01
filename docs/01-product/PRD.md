# Wivaah — Product Requirements Document (PRD)

**Document version:** 3.11
**Product:** Wivaah
**Repository:** `wivah`  
**Status:** Updated working baseline; verify against original PDF before production PDF

> This Markdown document is reconstructed from the Wivaah product decisions available in the project conversation. It is not a verbatim conversion of the original PRD PDF. Confirm unresolved requirements before implementation.

## 1. Product overview

Wivaah is a matrimonial platform where individuals and families can create and manage biodata profiles, discover suitable profiles, express interest, and share profile links. Administrators moderate profiles and manage platform safety.

## 2. Product goals

- Let brides and grooms register and manage their own profiles.
- Allow a parent or guardian to manage a profile on behalf of a bride or groom with explicit authorization and consent.
- Ensure profiles are reviewed before appearing in public discovery.
- Support profile discovery, profile viewing, shortlisting, and interest exchange.
- Protect personal information through role-based and profile-level access controls.
- Provide administrators with moderation, user-management, and audit capabilities.

## 3. User roles

| Role | Main responsibilities |
|---|---|
| Public visitor | View information explicitly permitted for public access |
| Bride / Groom | Register, create and manage own profile, discover profiles, express interest |
| Parent / Guardian | Manage an authorised profile within granted permissions |
| Admin | Review profiles, request changes, approve, reject, suspend and manage users |


A user may have access to more than one profile. A profile may have multiple authorised users.

## 4. User and profile lifecycle

### User statuses

- `PENDING_VERIFICATION`
- `ACTIVE`
- `SUSPENDED`
- `DELETED`

New members must verify email with a six-digit OTP (five-minute expiry) before setting a password and creating an active account. Signup proof is single-use and expires after ten minutes. Mobile remains optional and unverified; SMS is deferred. Returning members use email/password, with eligible existing mobile/password access retained. Password recovery uses verified-email OTP and revokes existing sessions. Authenticated members may add and verify email on their account. See Authentication Decisions v1.1 and Session Specification v1.1.

### Profile statuses

- `DRAFT`
- `PENDING_APPROVAL`
- `APPROVED`
- `REJECTED`
- `CHANGES_REQUESTED`
- `SUSPENDED`
- `ARCHIVED`

### Revision statuses

- `DRAFT`
- `PENDING_APPROVAL`
- `APPROVED`
- `REJECTED`
- `CHANGES_REQUESTED`

### Profile access

Access types:

- `OWNER`
- `GUARDIAN`
- `EDITOR`
- `VIEWER`

Access statuses:

- `PENDING`
- `ACTIVE`
- `REVOKED`

## 5. Core user journeys

### 5.1 Registration and sign-in

1. User starts registration with one identifier: email address or mobile number.
2. New users continue to account setup and choose a password; returning users can go to login.
3. New members verify email OTP, then create a password and required profile basics; the API activates the verified account and creates a secure server-side session.
4. Returning members sign in with email/password; eligible legacy mobile/password access remains. Recovery requires verified-email OTP.

### 5.2 Create and submit a profile

1. An active user creates a profile.
2. The user saves profile details as a draft.
3. The user uploads profile photos.
4. The user submits the profile for review.
5. The profile enters `PENDING_APPROVAL`.
6. An administrator reviews it and approves, rejects, or requests changes.

### 5.3 Parent or guardian manages a profile

1. A parent/guardian requests access to a profile.
2. The profile owner grants explicit consent/authorization.
3. The platform records the relationship, access type, status and consent.
4. The guardian can perform only the actions permitted by the granted access.
5. The owner can revoke access.

### 5.4 Edit an approved profile

1. An authorised user creates a new profile revision.
2. Changes are saved independently from the currently published revision.
3. The new revision is submitted for review.
4. The previously approved revision remains visible while the new revision is pending, unless the profile is separately suspended or unpublished.
5. On approval, the published-revision pointer is atomically updated.

### 5.5 Discover profiles and express interest

1. A user searches or browses profiles.
2. Search results include only eligible approved and published profiles that satisfy visibility and access rules.
3. The user views permitted profile information.
4. The user may shortlist a profile and express interest.
5. Interest status is tracked.

## 6. Functional requirements

### Authentication and accounts

- Require verified email OTP before new member registration completes.
- Sign in returning members with email and password; preserve eligible legacy mobile/password access.
- Recover passwords through verified email OTP, then require a fresh login.
- Allow signed-in members to add and verify an email on their existing account.
- Keep mobile optional and unverified until SMS OTP is approved and implemented.
- Preserve existing member accounts, sessions, private drafts, sharing and consent.
- Maintain secure sessions.
- Support account suspension and deletion workflows.
- Enforce role and account status checks.

### Profile management

- Create, read and update profile drafts.
- Support multiple profiles per user where authorised.
- Support profile access grants for guardians, editors and viewers.
- Record consent and allow revocation.
- Maintain revision history.
- Submit revisions for approval.

### Profile moderation

Administrators must be able to:

- Review pending submissions.
- Approve or reject submissions.
- Request corrections.
- Suspend and unpublish profiles.
- Restore eligible profiles.
- Review previous decisions and audit history.

### Search and discovery

- Search only profiles eligible for discovery.
- Apply visibility rules consistently.
- Support pagination and filtering.
- Do not expose private fields in public search responses.

### Public landing page and guest browsing — approved 15 December 2026

- The public landing page is available without an account and provides registration/sign-in actions plus guest browsing.
- The landing page uses the supplied design reference, Wivaah's primary color `#70283F`, Playfair Display headings and Inter body text. Use temporary imagery while building; replace it with approved, appropriately licensed production assets before public launch.
- Login and registration actions lead to a separate authentication experience. OTP entry is not part of the landing page.
- Guests may search and open profiles only when the profile is approved, published, eligible for discovery, and has profile visibility set to `PUBLIC`. A profile or section marked `REGISTERED_USERS` or `PRIVATE` is not exposed to a guest.
- Guest search supports a Bride/Groom selector (Bride is selected initially), city, age range, and broad profession/education filters. Bride selects profiles with `WOMAN` gender; Groom selects profiles with `MAN` gender. There is no All option in the MVP selector. Only filter fields present in the profile's permitted public projection may be used; filtering must not reveal a hidden field.
- Profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender remain governed by their `PUBLIC` profile visibility and can be opened by a valid public profile URL, but are not included by either Bride or Groom guest-search selection. Revisit this limitation before a broader public launch.
- A guest's profile summary may show all fields allowed by that profile's public privacy settings, including eligible approved photos that the owner enabled for public preview. It must use the same server-side public projection as guest search.
- Guests must sign in before shortlisting or expressing interest. Messaging and contact exchange are not available in the MVP; profile visibility does not disclose contact information.
- Use an **Approved** label for moderation approval. Do not label profiles **Verified** in a way that implies identity-document verification, which is outside the MVP.

### Signed-in member dashboard and public discovery — approved 19 December 2026

- The member area has Dashboard, Discover Matches, Shortlisted, and My Profile. Use one shared account header and responsive navigation; omit destinations that are not implemented. A member can search in Discover Matches, save an eligible public summary, revisit it in Shortlisted, and remove the save without contacting the candidate.
- Dashboard progress comes from the saved primary draft and the six required profile fields. Keep completion private and show optional profile suggestions separately. Provide one next action based on the saved profile status.
- Show up to three eligible public Bride summaries on the dashboard. Discover Matches supports Bride/Groom, age, city, broad profession/education, and pagination. Member summary links return to the dashboard or prior search as appropriate.
- These member discovery routes use the same server-enforced public projection as guest browsing. The approved `member-shortlists` change adds private saving for signed-in fictional local pilot accounts, including incomplete drafts; saving does not notify the candidate. Do not infer preferences or add ranking, contact details, interest, publishing, or OTP behavior here. Real-user shortlist eligibility with unverified contact details remains open.
- Preserve development-only demo routes separately from signed-in data. Production public discovery still requires at least one approved profile photo; the local seeded profile fixtures are not evidence that photo moderation eligibility has been implemented.
- See [`member-dashboard-discovery`](../../openspec/changes/member-dashboard-discovery/proposal.md) and the API notes in `../04-api/ADD.md`.

### Interests and shortlisting

- Express interest in another eligible profile.
- Accept, reject or withdraw an interest.
- Sending an interest authorizes sharing the sender's available account email and/or mobile if the recipient accepts. The recipient previews their own available contacts and explicitly accepts sharing. Once accepted, both participants can view each other's available contacts.
- For interests created before contact sharing was introduced, both participants must explicitly agree before contacts are revealed. Contact sharing does not require contact verification in the local pilot.
- Consent covers the member's current account contacts for that accepted interest. Later email or mobile updates become visible to the other participant automatically, with a notification that the contact details changed.
- Contact values are available only to the two participants through the accepted interest. They are excluded from discovery, profile summaries, and interest list data. Messaging remains out of scope.
- Prevent duplicate active interests between the same two profiles, including reverse-direction duplicates.
- Shortlist and remove shortlisted profiles.

### Photos

- Upload photos to private object storage using short-lived signed upload URLs.
- Store photo metadata in PostgreSQL.
- Associate photos with profile revisions.
- Expose photos only when the relevant revision and privacy rules permit it.

### Notifications

- Notify users about relevant events such as verification, profile review outcomes and interest activity.
- Notification delivery failure must not undo a successful profile submission or approval.

### Administration and audit

- Provide protected administrative workflows.
- Require stronger protection for administrator accounts, including MFA.
- Record sensitive administrative actions in audit logs.

## 7. Privacy and visibility

Supported visibility levels:

- `PUBLIC`
- `REGISTERED_USERS`
- `PRIVATE`

Public visitors may see only fields explicitly allowed by the platform's privacy rules. Protected details require authentication and appropriate authorization. Shared profile links must not bypass visibility, consent, or access checks.

## 8. Non-functional requirements

- Backend is the authority for business rules and authorization.
- Use secure session cookies (`HttpOnly`, `Secure`, appropriate `SameSite`).
- Apply CSRF protection where required by cookie-authentication configuration.
- Hash passwords using Argon2id or bcrypt.
- Rate-limit sensitive endpoints such as login, OTP/verification and interest submission.
- Do not log passwords, OTPs, session tokens or unnecessary sensitive profile data.
- Use pagination for potentially large result sets.
- Provide automated database backups and test restoration.
- Monitor application errors and service health.

Performance targets to validate under representative load:

- LCP: at or below 2.5 seconds.
- INP: at or below 200 milliseconds.
- CLS: at or below 0.1.
- Search API p95: at or below 500 milliseconds.

These are targets, not guarantees.

## 9. MVP scope

Included:

- Authentication and user management.
- Profile creation and editing.
- Guardian authorization and consent.
- Profile revisions and admin approval.
- Private photo upload and delivery.
- Profile search and discovery.
- Interests and shortlisting.
- Notifications.
- Admin moderation and audit trail.

## 10. Explicitly deferred

- Microservices.
- Kubernetes.
- Kafka, EventBridge or SNS.
- Elasticsearch/OpenSearch.
- Redis unless measured needs justify it.
- Real-time chat.
- AI matchmaking.
- Multi-region deployment.
- Separate admin backend.
- GraphQL.

## 11. Acceptance criteria

- Accounts in `PENDING_VERIFICATION` or `SUSPENDED` cannot perform protected actions. An active account with an unverified email/mobile may sign in with its password, but the unverified contact cannot be used for recovery or represented as verified.
- A profile cannot appear in discovery before approval and publication.
- Editing a published profile does not overwrite the currently published revision.
- Approval changes the published revision atomically.
- Guardian access requires recorded authorization and can be revoked.
- Search and shared links enforce visibility rules.
- Private photos are not exposed through permanent public object URLs.
- Administrative decisions are auditable.
- Duplicate active interests between the same pair of profiles are prevented.

## 12. Remaining decisions and reviews

The profile-field decisions listed in Section 13 are approved working MVP decisions. They are no longer open questions. The following items still require separate specification or review:

- OTP delivery provider and provider-specific operational configuration. Core OTP/session limits are specified in the Authentication Session Specification.
- Final field-level privacy matrix and public projection rules.
- Detailed admin versus Super Admin permission matrix.
- Data retention and account-deletion policy.
- Final legal/privacy review for applicable Indian data-protection requirements.
- Production backup retention, RPO/RTO and incident runbook.

## 13. Related documents

- `../02-architecture/SDAD.md`
- `../03-database/DDD.md`
- `../04-api/ADD.md`

---

# Approved MVP decisions — v3.1

**Decision status:** Approved as the working MVP baseline on 12 December 2026. These decisions supersede conflicting provisional recommendations elsewhere in this document unless explicitly changed later.

## A. Profile form structure

The profile form is organised into these ten sections:

1. **Basic Information:** name, gender, date of birth, height and marital status.
2. **Religion & Community:** religion, community and mother tongue.
3. **Location:** country, state and city.
4. **Education:** qualification and university/institution.
5. **Career:** profession, company/occupation and income range.
6. **Family Details:** family type, parents' details and siblings.
7. **Lifestyle:** food habits, smoking, drinking and hobbies.
8. **Partner Preferences:** preferred age range, location, education and profession.
9. **About Me:** personal description.
10. **Photos:** profile photo and additional photos.

Fields, validation, mandatory status and conditional visibility must be defined in the form specification before frontend implementation. Draft saving must allow incomplete profiles. Validate on both frontend and backend.

## B. Privacy and profile visibility

The platform supports `PUBLIC`, `REGISTERED_USERS` and `PRIVATE` visibility.

The following is the MVP default visibility policy. A user's visibility setting cannot override the platform's prohibition on exposing sensitive contact information.

| Information | Public visitor | Registered user |
|---|---|---|
| First name | Yes, if profile is public | Yes |
| Age | Yes, if profile is public | Yes |
| City | Yes, if profile is public | Yes |
| Education | No / limited preview | Yes, subject to profile visibility |
| Profession | No / limited preview | Yes, subject to profile visibility |
| Photos | Restricted preview only, if enabled | Subject to profile visibility and photo permissions |
| Phone number | Never by default | Never by default; only through a separately authorised sharing flow |
| Email | Never | Never by default |
| Full address | Never | Never |
| Family contact details | Never | Never |

The exact field-level response DTOs must enforce these rules. Hiding a field in the UI is not sufficient. Shared profile links must obey the same access rules.

## C. Registration and verification — current decision 2026-12-31

New registration requires a normalized email address and successful verification of a six-digit OTP that expires in five minutes. Verification issues a single-use signup proof valid for ten minutes; verification alone creates no account or session. Completion consumes the proof atomically with password, verified member account, private draft and session creation. Mobile is optional and remains unverified. Passwords have 10–128 NFC-normalized Unicode code points, allow spaces and have no character-class requirements. Returning members use email/password, with eligible existing mobile/password access preserved. Password recovery uses verified-email OTP and revokes existing sessions. Keep neutral responses and do not disclose contact existence.

Authenticated members may add and verify an email on the original account after rechecking their password. SMS OTP is deferred; mobile cannot substitute for email verification or password recovery. A locked-out legacy member without verified email receives no authentication bypass; support must independently verify identity before any authorized account change. Government identity-document verification remains outside this authentication change.

## D. Guardian workflow

A parent/guardian requests access to a profile. The profile owner receives the request and explicitly approves or rejects it. The platform records the consent, actor, target profile, granted access type, timestamp and revocation history.

Access types:
- `OWNER`: full control over the profile and its access grants.
- `GUARDIAN`: manage permitted profile information on behalf of the owner.
- `EDITOR`: edit permitted profile sections but cannot grant access or change ownership.
- `VIEWER`: read permitted profile information only.

The profile owner can revoke non-owner access. The backend must enforce permissions for each operation.

## E. Admin workflow

Admin reviewers can approve, reject or request changes to a submitted revision. Rejection and correction requests require a reason. Users can edit and resubmit a corrected revision. All decisions must be recorded in approval history and audit logs.

Suspension and restoration are controlled administrative actions with a recorded reason and actor. An appeal workflow is deferred from the initial MVP unless separately prioritised.

## F. Photo policy

MVP upload limits:
- Allowed formats: JPEG, PNG and WebP.
- Maximum file size: 5 MB per image.
- Maximum photos: 5 per profile.
- Private Cloudflare R2 storage.
- Short-lived signed upload and read URLs.
- Photo metadata associated with a profile revision.
- Admin moderation before photos become visible with an approved published revision.
- Users can reorder photos.
- Photo processing and moderation follow the MVP lifecycle in `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.
- Incomplete uploads expire after 24 hours and are removed by a daily, retryable cleanup job.

These limits are product defaults and may be adjusted through configuration after operational testing.

## G. API contract decisions

- REST API prefix: `/api/v1`.
- JSON request and response bodies, except direct object-storage upload.
- Secure session-cookie authentication.
- Page-based pagination for the initial release.
- Swagger/OpenAPI documentation.
- Consistent response and error envelopes, defined in `ADD.md`.

## H. Deployment and operations decisions

- Frontend: Cloudflare Pages.
- Backend: Render.
- Database: Neon PostgreSQL.
- Image/object storage: private Cloudflare R2.
- Email: Resend.
- Error monitoring: Sentry or equivalent.
- CI/CD: GitHub Actions.
- Secrets: hosting-provider environment secret configuration.
- Backups: automated PostgreSQL backups with restoration testing.
- Background jobs: PostgreSQL-backed outbox/job table initially.

## I. Repository and package management

Use a monorepo with npm workspaces. Shared TypeScript contracts may live in `packages/shared`, but frontend code must not depend on Prisma database models. Generate frontend API types from OpenAPI where practical.

## J. Remaining implementation details

The following are not blockers to accepting the baseline, but must be specified before the relevant feature is implemented:
- Field-by-field mandatory/optional status, data types, validation and conditional rules for the ten profile sections.
- OTP delivery provider and provider-specific operational configuration. Core OTP/session limits are specified in the Authentication Session Specification.
- Final field-level privacy matrix, including photo preview behaviour.
- Exact request/response schemas and error codes for each endpoint.
- Detailed admin role permissions and restoration eligibility.
- Advanced photo moderation, AI moderation and appeals are deferred beyond MVP.
- Production backup retention, recovery objectives and incident runbook.


## Profile field specification alignment (v1.0 — proposed)

The profile creation and editing experience uses ten sections: Basic Information, Religion & Community, Location, Education, Career, Family Details, Lifestyle, Partner Preferences, About Me, and Photos. The detailed field-level specification is maintained in `Wivaah_Profile_Field_Specification_v1.0.md`. It defines field names, data types, requiredness, validation limits and conditional rules.

The following are required before submission in the current proposal: `displayName`, `gender`, `dateOfBirth`, `maritalStatus`, `countryCode`, and `city`. The profile subject must be at least 18. Drafts may be incomplete; submission validation is server-side. Most education, career, religion/community, family and lifestyle attributes remain optional. Photos are optional at submission under the current proposal.

All edits to an approved profile create a new revision. The existing approved revision remains visible while the new revision is pending review. Profile data is revision-scoped; an approved revision is immutable.

**Decision status:** The profile-field decisions were approved on 12 December 2026 and are consolidated in Section 13. Remaining catalogue-provider and privacy decisions are tracked separately.

## Proposed field-level privacy matrix (owner approval required)

| Field group | Public visitor | Signed-in eligible user | Owner / authorised guardian | Admin reviewer |
|---|---|---|---|---|
| Display name | First/chosen display name only, if profile is PUBLIC | Same | Full permitted profile data | Full data needed for moderation |
| Calculated age | Only if profile is PUBLIC | If profile visibility allows | Yes | Yes |
| Date of birth | Never | Never | Yes | Only if needed for age/safety review |
| Gender and marital status | Only if explicitly enabled by profile visibility | If profile visibility allows | Yes | Yes |
| Religion, community, mother tongue | Hidden by default | Hidden unless owner enables registered-user visibility | Yes | Only if needed for moderation |
| City / country | City/country only if PUBLIC | If profile visibility allows | Yes | Yes |
| Education and career | Limited preview only if PUBLIC; no employer or income by default | Full selected fields if owner enables registered-user visibility | Yes | Yes |
| Family details | Hidden | Hidden unless owner enables registered-user visibility | Yes | Only if needed for moderation |
| Lifestyle | Hidden | Hidden unless owner enables registered-user visibility | Yes | Only if needed for moderation |
| Partner preferences | Never in public profile | Not exposed to other users | Yes | Only if needed for moderation |
| About me / headline | Headline and approved description if PUBLIC | As configured by owner | Yes | Yes |
| Photos | No photo unless owner opts into public preview and photo is approved | Approved photos only where access permits | Yes | Yes |
| Phone, email, exact address, family contact details | Never | Never by default; separate authorised contact-sharing flow only | Owner can manage own details | Restricted access only where operationally necessary |
| Guardian/access/consent records | Never | Never | Owner can view/manage grants | Restricted operational access |

Visibility is enforced on the server for profile cards, detail APIs, search results, shared links, image delivery and exports. A shared URL is not a privacy bypass. `PRIVATE` profiles are excluded from discovery; `REGISTERED_USERS` profiles require authentication; `PUBLIC` profiles may expose only the explicitly approved public projection. Admin access is role-based and audited, not a general public visibility override.



## 13. Approved profile-field decisions — 12 December 2026

The product owner approved the following profile-field defaults. These decisions supersede conflicting provisional wording in earlier sections and supporting specifications.

| Topic | Approved MVP decision |
|---|---|
| Gender | `WOMAN`, `MAN`, `NON_BINARY`, `SELF_DESCRIBED`, `PREFER_NOT_TO_SAY`; require a description for `SELF_DESCRIBED`. |
| Marital status | `NEVER_MARRIED`, `DIVORCED`, `WIDOWED`, `SEPARATED`, `OTHER`; require a description for `OTHER`. |
| Religion/community | Optional. |
| Education | Optional. |
| Career | Optional. |
| Family details | Optional. |
| Income | Optional configurable annual income bands; do not collect exact salary. Initial bands are below 3 LPA, 3–5, 5–10, 10–20, 20–30, 30–50 and 50 LPA+, plus `PREFER_NOT_TO_SAY`. |
| Currency | INR only in the initial India MVP. Persist currency using ISO 4217 code (`INR`) so future currencies can be added without redesign. |
| Location | Maintain country, state and city catalogue/master data; country uses ISO 3166-1 alpha-2. Store stable catalogue IDs where available. |
| Mother tongue | Support multiple languages; one may be marked as primary. |
| Photos | Optional for draft creation and submission. At least one approved photo is required before a profile can become publicly discoverable. |
| Name | Store `displayName` in the matrimonial profile. Do not collect a separate legal name in the MVP. Account registration name remains a separate account field and is not automatically public. |

The submission-required profile fields remain `displayName`, `gender`, `dateOfBirth`, `maritalStatus`, `countryCode` and `city`; profile subject must be at least 18. Religion/community, education, career and family details remain optional. A profile may be submitted without photos, but cannot enter public discovery until it has at least one approved photo.

## Approved privacy decisions — 12 December 2026

The MVP privacy policy is approved and maintained in `../06-privacy/Wivaah_Privacy_Matrix_v1.2.md`. Public profiles may show gender and marital status. Owners use profile presets plus section-level overrides. Religion/community, family and lifestyle are hidden from registered users unless the owner opts each section in; these sections are not public in the MVP. Public photo previews require per-photo owner opt-in and moderation approval. Public education/career previews are limited to highest qualification and broad profession/industry; institution, graduation year, employer, income and detailed work location remain hidden. Standard moderators receive calculated age and age-eligibility result, not exact DOB. All read paths must enforce the same server-side projection.

## Authentication decision — interim no-OTP registration (2026-12-17; superseded 2026-12-31)

The first registration step accepts either an email address or a mobile number, followed by password account setup for new users. Existing users sign in with their identifier and password. No OTP is sent or required during this interim flow. Contacts are marked unverified; unverified contacts cannot be used for password recovery or treated as proof of contact ownership. Do not expose contact existence; use a neutral prompt to log in. This supersedes the earlier OTP-required activation rule for the interim flow.


## Historical authentication and session decision — superseded 2026-12-17

The previously approved passwordless email OTP policy and email-only channel no longer describe the interim flow. Use email-or-mobile plus password for interim registration/login; retain OTP as a future requirement for both email and mobile. Apply the current session and security requirements in `07-authentication/Authentication_Session_Specification_v1.0.md`.


## Approved decision — Admin role model (2026-12-12)

The initial MVP uses **one administrative role: `ADMIN`**. There are no separate `SUPER_ADMIN` or `SUPPORT_ADMIN` roles in the MVP. An Admin handles profile and photo moderation, user reports, account moderation, and administrative operations within the documented permission boundaries.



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



## Approved decision — Recommended matching rules (2026-12-13)

Wivaah MVP supports both manual discovery and automatic recommendations. Recommended matches use the profile owner's saved partner preferences and a transparent weighted score.

- The profile owner chooses which supported partner preferences are mandatory (hard filters) and which are flexible (scored preferences).
- The initial weighted score is out of 100: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, and height 5.
- A small freshness bonus may influence ordering among otherwise eligible profiles. It must never override mandatory preferences. Its exact numeric value is configurable and remains to be calibrated.
- Approved and published profiles with incomplete information may remain eligible, but receive a lower confidence/quality treatment. Missing data must not be treated as a positive match.
- A profile viewed by the same user is suppressed from that user's recommended feed for 30 days. This is a recommendation-feed rule, not a block and not a restriction on deliberate manual search.
- The UI displays a match percentage derived from the weighted score. It must be explained as preference alignment, not a prediction of relationship or marriage success.
- All results remain subject to publication, privacy, consent, access and safety rules.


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

## Approved decision — India-only reference data (2026-12-13)

Wivaah MVP is India-only. International location catalogues and GeoNames integration are out of scope. Indian location data follows India → State/UT → District → Sub-district → Locality, with PIN code maintained separately. LGD is the selected primary source direction for Indian administrative locations, subject to production access and reuse verification.

Religion, community, education and profession catalogues are Wivaah-managed and admin-maintained. Mother-tongue/language starts from Census of India reference material and is not restricted to the 22 Scheduled Languages. Users can choose `Other` and request missing values; unreviewed free text is not a canonical searchable/matchable value. See `../10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md` for ownership, import, lifecycle and verification requirements.


## Deferred SMS OTP requirement (approved scope boundary, 2026-12-31)

Email OTP is required for registration, recovery, enrollment and authenticated email addition. SMS and mobile verification remain deferred; do not enable mobile OTP until an SMS provider and India DLT requirements are approved. See `../07-authentication/Authentication_Session_Specification_v1.1.md`.


### Photo operations (MVP)

The MVP photo upload, processing, moderation and abandoned-upload cleanup rules are defined in `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`. The specification is authoritative for photo lifecycle states, the basic admin checklist and 24-hour incomplete-upload expiry. This operational expiry applies only to incomplete uploads and does not approve a general data-retention schedule.
