
## 2026-12-15 — Public landing page and guest discovery (APPROVED)

- The landing page and guest browsing/search are available without registration.
- Guests may browse and open only approved, published, discovery-eligible profiles with `PUBLIC` visibility.
- Public summaries use the profile's permitted public projection, including photos only when approved and individually opted into public preview.
- Guest search filters: Bride/Groom (Bride selected initially, no All option), city, age range, and broad profession/education, only where the filtered field is itself public. Bride/Groom map to `WOMAN`/`MAN` profile genders.
- Use temporary images during development; select approved/licensed production assets before launch. OTP entry remains outside the landing page and in the separate authentication experience.
- Sign-in is required to shortlist or express interest. Messaging and contact exchange remain unavailable in MVP.
- Use the label **Approved** for moderation status; do not imply identity-document verification, which is out of scope.
- **Pending review before broader public launch:** decide how guest search should include public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender. Under the MVP Bride/Groom-only selector, neither option returns these profiles; direct public profile URLs remain available under the normal privacy rules.
- Details are maintained in the PRD, architecture, API design and privacy matrix.

## 2026-12-15 — Email OTP signup experience (APPROVED)

- Signup collects email only; the user enters a six-digit OTP before account activation.
- After successful registration verification, route to the current member dashboard at `/dashboard`.
- The current dashboard is a sample-data preview. Profile setup/onboarding after verification is deferred and must be decided as a later flow.
- Email OTP is the only MVP authentication channel; mobile/SMS remains deferred as recorded in the authentication decisions.
- Full authentication requirements and policy: `07-authentication/Authentication_Decisions_v1.0.md` and `07-authentication/Authentication_Session_Specification_v1.0.md`.

## 2026-12-15 — Local dashboard demo access (APPROVED)

- Keep email OTP as the only real-user signup/login flow; do not authenticate users by email address alone.
- Provide a labeled local development preview for the sample member dashboard without creating an account or session.
- Make the demo preview route available only in development builds and redirect from it in production.

## 2026-12-16 — Local mock member profile preview (APPROVED)

- While real OTP delivery and member authentication are being designed, provide a development-only mock member profile flow using the Rahul Sharma sample.
- Let the local preview explore the ten documented profile sections and save fictional draft values through a loopback-only, development API endpoint to a dedicated local PostgreSQL table. Do not treat those values as real member data.
- Enable the API endpoint only when `NODE_ENV=development` and `LOCAL_MOCK_MEMBER_ENABLED=true`; also require the configured web origin and a loopback connection.
- Keep the mock route unavailable in production. It is a UI/product preview, not a substitute login or production persistence mechanism.
- The Photos section may preview file selection only; actual private upload, processing, moderation, and visibility remain a separate implementation.

## 2026-12-13 — Recommendation behaviour v1.0 (APPROVED)

- User-approved: normalised weighted score out of 100.
- User-approved: mandatory/flexible status chosen by user for each preference.
- User-approved: missing data excluded from score denominator; not a mismatch.
- User-approved: freshness bonus up to 3 points, final score capped at 100.
- User-approved: show top three matching reasons.
- User-approved: recalculate on profile/preferences change; nightly refresh.
- User-approved: 15-minute cache with invalidation after relevant changes.

## 2026-12-13 — India-only reference data (Approved)

- Wivah MVP scope is India-only; international location catalogues and GeoNames are out of scope.
- Location hierarchy: India → State/UT → District → Sub-district → Locality; PIN code remains separate.
- LGD selected as primary administrative-location source direction, subject to access/reuse verification.
- Religion, community, education and profession are Wivah-managed; Census of India material is the starting language/mother-tongue reference and the catalogue is not limited to the 22 Scheduled Languages.
- Admin-managed catalogues; users may submit missing-value requests. `Other` is available, but unreviewed free text is not a canonical structured value.
- Optional hierarchies: Religion → Community → optional Sub-community; Education level → Qualification; Industry → Profession.
- Full specification: `10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`.
- Still open: source access/licence verification, PIN-code source verification, initial catalogue curation and detailed implementation contracts.


## 2026-12-13 — Email-only OTP for MVP (Approved; supersedes prior channel decision)

- Resend is selected as the MVP email OTP delivery provider.
- MVP registration requires email; email OTP verification is required before account activation.
- Passwordless email OTP is the only authentication channel in MVP.
- Mobile number is optional and unverified in MVP; it cannot be used for login, recovery or verified contact exchange.
- SMS delivery and mobile OTP verification are deferred to Phase 2. MSG91 is not selected/approved for MVP.
- NestJS remains responsible for OTP generation, protected verifier storage, expiry and verification. Resend only delivers email.
- Add persistent outbox/delivery tracking, provider message IDs, idempotency, signed webhook verification, deduplication, bounded retries and neutral failure responses.
- Provider acceptance is not proof of delivery; failed delivery never activates an account.
- Preserve provider adapter boundary for future SMS without enabling SMS in MVP.
- Full requirements: `07-authentication/Authentication_Session_Specification_v1.0.md`.


## 2026-12-13 — MVP photo operations (APPROVED)

- Keep photo operations MVP-simple: private R2 storage, PostgreSQL metadata and existing PostgreSQL-backed jobs; no AI moderation or separate queue infrastructure.
- Approved upload limits remain JPEG/PNG/WebP, 5 MB per image and 10 photos per profile.
- Separate processing states (`UPLOADING`, `PROCESSING`, `READY`, `FAILED`, `EXPIRED`) from moderation states (`PENDING_REVIEW`, `APPROVED`, `REJECTED`, `REMOVED`).
- Processing generates a resized display image and thumbnail; retry processing up to three times.
- Single `ADMIN` role manually approves or rejects using the six-point checklist; rejection requires a reason and all decisions are audited.
- Public photo preview requires both approval and per-photo owner opt-in. At least one approved photo is required before public discovery, but public-preview opt-in is not required for that eligibility check.
- Incomplete uploads expire after 24 hours; a daily idempotent job removes their R2 objects and updates records. This does not approve a general retention/deletion schedule, which remains deferred.
- Full specification: `11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.
