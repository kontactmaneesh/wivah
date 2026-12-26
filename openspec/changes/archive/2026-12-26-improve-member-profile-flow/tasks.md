# Tasks

## 1. Save optional physical and partner-height details

- [x] 1.1 Add nullable preferred-height columns to `ProfileRevision` and commit an additive Prisma migration; verify Prisma schema validation and migration against the local database with existing rows intact.
- [x] 1.2 Extend the owner draft DTO, save/read mapping, web types, and API client for optional positive whole-centimetre values without assuming a product-specific upper bound; enforce ordered preferred min/max and verify omitted values, save/read-back, invalid values, and unchanged saved data after rejection.
- [x] 1.3 Update the `/api/v1` OpenAPI profile draft contract and profile field documentation for the optional values; explicitly retain the height-range decision as unapproved and verify contract generation or schema checks and that required-field count remains six.

## 2. Build the contextual My Profile editor

- [x] 2.1 Split the real member form into Basic information, Physical details, Location, Education & career, About me, and Partner preferences panels with profile-only section navigation; verify switching panels keeps unsaved values and Dashboard, Discover Matches, and Shortlisted show no profile section menu.
- [x] 2.2 Show six required details, missing-field guidance, optional labels, and conditional-explanation errors in the sectioned editor; verify a new account shows 3/6, a complete required set shows 6/6, and omitted optional fields do not block Review & submit.
- [x] 2.3 Place optional personal height in Physical details and optional preferred height bounds in Partner preferences using shared controls; verify field-associated validation, save/read-back after refresh, and no changes to matching behavior.
- [x] 2.4 Preserve Save draft, saved-revision Review & submit, status/feedback, and read-only pending/decision views after refactoring; verify the existing submission checks and member profile journey pass.
- [x] 2.5 Check desktop and narrow viewports, keyboard focus and section navigation, enlarged text, labels, errors, and screen-reader announcements; verify against the existing accessible UI presentation spec and record any limitations in implementation status.

## 3. Add the safe saved-state preview

- [x] 3.1 Add an owner-only, no-store `GET /api/v1/profiles/:profileId/preview` endpoint with a server-side member-view allowlist; verify owner access, other-member/guest rejection, partial draft handling, and exclusion of contact, exact birth date, and partner preferences.
- [x] 3.2 Add Preview as a member to My Profile with Save/Discard/Cancel handling for unsaved edits and a retryable load error; verify it displays only the saved revision and never changes status or submits the profile.
- [x] 3.3 Keep Preview as a member distinct from Review & submit and show the private-draft notice plus a return-to-editor action; verify the owner can preview then submit a saved complete draft while the existing confirmation still appears.
- [x] 3.4 Document the preview endpoint and privacy boundary in the OpenAPI contract and privacy documentation; verify guest, signed-in discovery, candidate detail, and shortlist responses omit partner preferences.

## 4. Record decisions and run journey checks

- [x] 4.1 Record the shipped profile journey and that no product-specific height range is approved in `docs/DECISION_LOG.md` and `docs/IMPLEMENTATION_STATUS.md`; verify those records distinguish local implementation from later production policy and do not claim photo upload or ranking changes.
- [x] 4.2 Run API/web builds and relevant profile, privacy, submission, and accessibility checks; verify the saved draft → preview → submit → pending → admin decision journey with the local API and PostgreSQL, including refresh and rejection paths.
