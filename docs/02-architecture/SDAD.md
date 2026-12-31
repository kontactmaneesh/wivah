# Wivaah — System Design & Architecture Document (SDAD)

**Document version:** 2.0
**Product:** Wivaah
**Status:** Updated working baseline; verify against original PDF before production architecture PDF

> Reconstructed from project decisions available in the conversation. This is not a verbatim conversion of the original PDF.

## 1. Purpose

Describe the proposed application architecture, technology choices, major modules, data flow, security boundaries, deployment approach and scaling strategy for Wivaah.

## 2. Architecture decisions

| Layer | Technology / decision |
|---|---|
| Frontend | React, TypeScript, Vite |
| UI styling | Tailwind CSS |
| Backend | Node.js, NestJS, TypeScript |
| Architecture style | Modular monolith |
| API | REST, documented with Swagger/OpenAPI |
| Database | PostgreSQL, initially Neon |
| ORM | Prisma |
| Image/object storage | Cloudflare R2, private bucket |
| Authentication | Secure session-based authentication |
| Email | Resend |
| Frontend hosting | Cloudflare Pages |
| Backend hosting | Render |
| Source control | GitHub |
| CI/CD | GitHub Actions |
| Error monitoring | Sentry or equivalent |

## 3. High-level architecture

```mermaid
flowchart TD
    U[Browser / React application] -->|HTTPS REST| API[NestJS API]
    API --> AUTH[Authentication and authorization]
    API --> MOD[Business modules]
    MOD --> DB[(PostgreSQL)]
    API --> R2[Private Cloudflare R2]
    API --> MAIL[Email provider]
    API --> OBS[Monitoring and error reporting]
    ADMIN[Admin browser] -->|HTTPS REST| API
```

The browser communicates with the backend over HTTPS. The backend owns business logic, authorization and data access. The frontend must not connect directly to PostgreSQL or receive storage credentials.

## 4. Architectural style

Use one deployable NestJS backend organised into business modules. This keeps deployment and operations straightforward while preserving clear boundaries between domains.

Do not introduce microservices for the MVP.

## 5. Backend modules

- **Auth:** registration, sign-in, sign-out, sessions and verification.
- **Users:** user account details and account lifecycle.
- **Profile Access:** owner, guardian, editor and viewer permissions.
- **Profiles:** profile lifecycle and profile-level operations.
- **Profile Revisions:** immutable/reviewable profile versions.
- **Photos:** upload authorization, metadata and signed access.
- **Approvals:** moderation queues and approval decisions.
- **Consent:** consent capture, history and revocation.
- **Search:** filtering and discovery of eligible published profiles.
- **Interests:** interest and shortlist workflows.
- **Notifications:** notification records and delivery.
- **Admin:** administrative operations.
- **Audit:** security-sensitive and administrative event history.

## 6. Profile revision and approval design

A profile has multiple revisions. The profile record stores a `published_revision_id` that identifies the exact approved revision currently visible to eligible viewers.

When an approved profile is edited:

1. Create a new revision.
2. Keep the published revision unchanged.
3. Submit the new revision for review.
4. Record the moderation decision.
5. On approval, update the published revision pointer in a database transaction.

This prevents unreviewed edits from becoming public. A profile may still be suspended or unpublished independently.

## 7. Guardian access and consent

A profile may be managed by more than one user. Store access grants separately from the profile itself.

- Access types: `OWNER`, `GUARDIAN`, `EDITOR`, `VIEWER`.
- Access statuses: `PENDING`, `ACTIVE`, `REVOKED`.
- Consent statuses: `PENDING`, `GRANTED`, `WITHDRAWN`, `REJECTED`.

Every protected profile operation must verify both the user's account permissions and the user's active access to the specific profile.

## 8. Photo storage flow

1. Frontend requests an upload authorization from the API.
2. Backend verifies the user's profile-level permission.
3. Backend issues a short-lived signed upload URL for the private R2 bucket.
4. Browser uploads the file directly to R2.
5. Frontend confirms the upload with the API.
6. Backend validates and stores photo metadata in PostgreSQL.
7. Photo metadata is associated with the relevant profile revision.
8. A processing job validates the completed object, creates a resized display image and thumbnail, and marks the photo ready for moderation.
9. The photo enters `PENDING_REVIEW`; the `ADMIN` role approves or rejects it with a reason.
10. Read access is provided through short-lived signed URLs after authorization and only for eligible approved photos.

Never expose R2 credentials to the browser. Do not use permanent public URLs for private photos.

## 9. Notifications and background work

Potential asynchronous work includes:

- Verification and account emails.
- Profile-submission notifications.
- Approval/rejection notifications.
- Interest notifications.
- Image processing and thumbnails.
- Daily cleanup of incomplete uploads expired after 24 hours.

For the MVP, use a PostgreSQL-backed job table or transactional outbox pattern. Jobs must be retryable and idempotent. Email delivery failure must not roll back a successful profile submission. Consider BullMQ/Redis only when operational needs justify it.

## 10. Search

Use PostgreSQL filtering and indexes initially. Search must query only the currently published, approved revision and enforce visibility rules. Use pagination and avoid returning protected fields.

Adopt a dedicated search engine only if measured PostgreSQL capabilities become insufficient.

## 11. Security architecture

- Password hashing with Argon2id or bcrypt.
- Secure, HTTP-only session cookies.
- CSRF protection appropriate to cookie-based authentication.
- Backend role-based and profile-level authorization on every protected operation.
- Guardian authorization and revocable consent.
- Private object storage and short-lived signed URLs.
- MFA for administrators.
- Rate limiting for authentication, verification and interest endpoints.
- Secrets stored in hosting-provider secret configuration, never committed to GitHub.
- Audit sensitive administrative actions.
- Avoid logging credentials, tokens, OTPs or unnecessary personal data.

## 12. Deployment architecture

- React frontend hosted on Cloudflare Pages.
- NestJS API hosted on Render.
- PostgreSQL hosted initially on Neon.
- Photos stored in Cloudflare R2.
- Email sent through Resend.
- GitHub Actions runs checks and deployment workflows.

Production deployment must include HTTPS, environment-specific configuration, database backups, monitoring and a tested restoration procedure.

## 13. Repository structure

```text
wivah/
├── apps/
│   ├── web/                 # React frontend
│   └── api/                 # NestJS backend
├── packages/
│   └── shared/              # Shared types/utilities where appropriate
├── docs/
│   ├── 01-product/PRD.md
│   ├── 02-architecture/SDAD.md
│   ├── 03-database/DDD.md
│   └── 04-api/ADD.md
├── infrastructure/
├── .github/workflows/
├── .gitignore
├── package.json
└── README.md
```

## 14. Scalability plan

### MVP

- One NestJS application.
- Managed PostgreSQL.
- R2 for photos.
- Database indexes and pagination.
- CDN delivery for frontend assets.
- No Redis or microservices by default.

### Growth

- Run multiple API instances if required.
- Add Redis only for a demonstrated caching or job-processing need.
- Add background workers for heavier processing.
- Tune queries, connection pooling and indexes.
- Consider read replicas if justified by measured read load.

### Larger scale

- Autoscaling and database capacity upgrades.
- Dedicated search only if PostgreSQL is insufficient.
- Separate background processing where warranted.
- Formal disaster recovery and capacity planning.

## 15. Public and member frontend

The web application has a public experience and an authenticated member experience. The public landing page and guest discovery routes work without a session; the member dashboard and account actions require authentication. The shared member shell contains `/dashboard`, `/member/discover`, `/member/discover/:profileId`, and `/member/profiles`. Member discovery uses the same read-only public projection as guest browsing; the frontend session gate does not expand API visibility. Frontend route guards are for navigation only; the API enforces access and privacy. The landing and member pages follow the Wivaah design system: primary color `#70283F`, Playfair Display headings and Inter body text. Use temporary images in development and replace them with approved/licensed production assets before launch. Keep login/registration in the separate authentication experience; OTP is parked for the current flow and reserved for a future email/mobile verification milestone.

Shared typography, semantic color and control tokens, focus, reflow, and accessibility rules are maintained in [`UI_Design_System.md`](UI_Design_System.md). Frontend changes must follow that guide; its current all-route migration and verification status is tracked in `docs/IMPLEMENTATION_STATUS.md`.

## 16. Frontend performance

- Route-level lazy loading and code splitting.
- TanStack Query for server state.
- React Hook Form for forms.
- Debounced search.
- Pagination or virtualization for long lists.
- Avoid unnecessary re-renders.
- Measure Core Web Vitals.

## 17. Testing and operations

Use unit, integration and end-to-end tests. Load test login, search, profile viewing, uploads, submissions and admin review using representative data. Measure p95/p99 latency, error rate, throughput, CPU, memory and database connections. Test database and email-provider failure scenarios.

## 18. Key trade-offs

- Modular monolith reduces deployment complexity while retaining module boundaries.
- PostgreSQL supports transactional approval workflows and initial search needs.
- Private R2 storage protects profile photos.
- Session cookies avoid exposing session tokens to frontend JavaScript.
- Deferring distributed infrastructure reduces cost and operational burden for the MVP.

## 18. Related documents

- `../01-product/PRD.md`
- `../03-database/DDD.md`
- `../04-api/ADD.md`

---

# Approved MVP architecture decisions — v1.1

**Decision status:** Approved working baseline on 12 December 2026.

## 19. Hosting and deployment

| Component | Approved platform |
|---|---|
| Frontend | Cloudflare Pages |
| Backend | Render |
| PostgreSQL | Neon |
| Private object storage | Cloudflare R2 |
| Email delivery | Resend |
| Error monitoring | Sentry or equivalent |
| CI/CD | GitHub Actions |

Use separate development, staging and production configuration. Secrets must be stored in hosting-provider secret settings or an approved secret manager, never in source control. Configure HTTPS and restrictive CORS for the production frontend origin.

## 20. Repository and workspace

Use npm workspaces in a single GitHub repository:

```text
wivah/
├── apps/
│   ├── web/                    # React + TypeScript + Vite
│   └── api/                    # NestJS + TypeScript
├── packages/
│   └── shared/                 # Shared contracts and utilities
├── docs/
│   ├── 01-product/PRD.md
│   ├── 02-architecture/SDAD.md
│   ├── 03-database/DDD.md
│   └── 04-api/ADD.md
├── infrastructure/
├── .github/workflows/
├── package.json
├── package-lock.json
└── README.md
```

Shared packages must contain stable cross-application contracts only. Do not share Prisma models with the frontend. Prefer OpenAPI-generated API client types to hand-maintained duplicate API definitions where practical.

## 21. Deployment pipeline

GitHub Actions should run, at minimum:
- Dependency installation using the committed lockfile.
- Formatting/lint checks.
- Type checking.
- Unit and integration tests.
- Production build.
- Deployment steps for the relevant environment after the required branch/review checks.

Database migrations must be reviewed and applied as a controlled deployment step. Avoid automatically running destructive migrations without an explicit release procedure.

## 22. Backup, restore and operations

- Enable automated PostgreSQL backups according to the selected Neon plan and retention settings.
- Document recovery steps and test restoration periodically.
- Monitor API errors, latency and availability.
- Monitor email delivery and background job failures.
- Keep operational secrets out of logs.
- Define production incident ownership and rollback steps before public launch.

## 23. Background processing

Use a PostgreSQL-backed transactional outbox/job table for the MVP. Email, verification notifications, photo processing and abandoned-upload cleanup should be retryable and idempotent. A provider outage must not undo a successful business transaction. Consider a dedicated worker or queue technology only when load and operational needs justify it.

## 24. Security boundary reminders

The backend remains the authority for authorization and data access. The React application must never connect directly to PostgreSQL or receive R2 credentials. All profile reads, signed photo URL issuance and guardian operations must enforce account, role, profile-access, consent and visibility rules.


## Profile data and privacy architecture alignment

The profile domain follows a ten-section revision-scoped contract: Basic Information, Religion & Community, Location, Education, Career, Family Details, Lifestyle, Partner Preferences, About Me and Photos. Detailed field definitions are maintained in `Wivaah_Profile_Field_Specification_v1.0.md`; they are proposed pending owner confirmation.

The backend is the policy enforcement point. A shared authorization/projection layer must be used by search, profile details, shared links, recommendations and photo delivery. Public visibility never implies public access to every stored field. Contact information and exact addresses remain private by default; partner preferences and guardian/consent records are not exposed to other users.

Photo uploads use private R2 objects. The API issues constrained upload authorization, verifies the completed object and metadata, applies the MVP lifecycle in `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`, and only issues short-lived read URLs after the viewer passes access checks.



## Approved profile-field implementation decisions — 12 December 2026

The application must use the approved profile enums, optionality and data rules documented in `../05-profile-specification/Wivaah_Profile_Field_Specification_v1.0.md`. India-only location and language catalogues follow the approved reference-data specification in `../10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`. reference data, not hard-coded UI-only lists. The initial India release enables INR only, while persisting ISO currency codes. Profile submission does not require photos; the publication eligibility check requires at least one approved photo on the published revision before public discovery. The matrimonial profile stores a display name only; account registration identity remains separate. Field-level privacy must be enforced through a shared backend projection/authorization layer and is not implied by these data-model decisions.

## Approved privacy architecture decisions — 12 December 2026

The approved MVP privacy matrix is `../06-privacy/Wivaah_Privacy_Matrix_v1.2.md`. Implement one backend projection/authorization policy used by search, cards, profile details, recommendations, shared links, exports and photo URL issuance. Support profile visibility presets with controlled section overrides and per-photo public-preview opt-in. Public photo delivery uses derived preview assets only; originals remain in private R2. Standard moderation views receive calculated age and age-eligibility outcome, not DOB. Cache keys and invalidation must respect viewer identity and visibility changes.

## Authentication decision — interim password flow (2026-12-17)

The interim Auth module accepts email or mobile plus password for registration and login; it does not send or require OTP. Supplied contacts remain unverified. Do not expose a contact-existence lookup or use unverified contacts for recovery. Future OTP delivery must support email and mobile/SMS; Resend is selected for email and an SMS provider remains unselected. Detailed requirements and open decisions are in `../07-authentication/Authentication_Session_Specification_v1.0.md`.


## Authentication architecture decisions — current interim flow

The interim Auth module verifies email/mobile plus password and creates a server-side session. Passwords use a modern adaptive hash; rate-limit signup and login, return generic errors, and protect cookie-authenticated requests with CSRF/Origin checks. Keep email/mobile contact verification states separate from account/session authentication. OTP code and email outbox components remain a future capability; future delivery must support email and SMS through provider adapters. See `07-authentication/Authentication_Session_Specification_v1.0.md`.


## Approved decision — Admin role model (2026-12-12)

The MVP has a single administrative role, `ADMIN`. Do not implement separate Super Admin or Support Admin roles, separate admin applications, or role hierarchies at this stage. Enforce admin authorization in the NestJS backend using explicit permissions/policies, require MFA for admin accounts, and audit all privileged actions.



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



## Approved decision — Matching engine (2026-12-13)

Implement matching as a dedicated `Matching` module inside the existing NestJS modular monolith. It consumes approved/published profile projections and saved partner preferences; it does not become a separate service for the MVP.

The module applies owner-selected mandatory preferences as eligibility predicates, then calculates the approved weighted preference-alignment score for flexible criteria. Initial weights: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, height 5 (total 100). A small configurable freshness bonus may affect ordering only after mandatory eligibility. Exact bonus magnitude is intentionally left configurable for calibration.

Recommendation generation must exclude ineligible/private profiles, avoid recommending a profile viewed by the same user during the preceding 30 days, and apply a lower confidence/quality treatment to incomplete approved profiles. Manual search is not subject to the 30-day recommendation suppression. The displayed percentage represents preference alignment only.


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

## Approved decision — India-only reference-data architecture (2026-12-13)

Implement reference data as an internal domain/module in the modular monolith. Wivaah owns immutable internal IDs; source codes and source metadata are stored separately. India-only administrative location data is imported through a controlled staging/reconciliation process, with LGD as the primary source direction subject to access/reuse verification. Wivaah admins manage the other catalogues and approve user-submitted missing-value requests. Do not add GeoNames or international location feeds to MVP. See `../10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`.


## Approved decision — MVP notification delivery architecture (2026-12-13)

For the future OTP milestone, Resend is selected for email delivery and an SMS provider remains to be selected. Use channel-specific provider adapters and a persistent outbox so providers do not own OTP generation/verification. Provider acceptance is not delivery confirmation. Approve SMS provider, India DLT compliance, limits and failure handling before enabling mobile OTP.


### MVP photo processing and moderation

Use the PostgreSQL-backed job/outbox mechanism already selected for MVP. Processing and cleanup jobs must be idempotent and retryable; no Redis/BullMQ dependency is introduced for photo operations. The daily cleanup job expires incomplete uploads after 24 hours and removes their associated R2 objects. See `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.
