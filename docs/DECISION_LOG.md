## 2027-01-02 — Member interest notifications (APPROVED FOR LOCAL IMPLEMENTATION)

- After a committed send, notify the receiving member with “Interest received”. After a committed acceptance, notify the sending member with “Interest accepted”. Do not notify on decline, withdrawal, failed transitions or a sender's own send confirmation.
- Reuse the member notification bell, inbox, read state, retained history and bounded recovery. Persist a distinct interest target and stable interest ID key; recover missing events from durable interest rows after restart without duplicating notices or resetting read timestamps.
- Suppress an undelivered received notice if the interest is already declined or withdrawn. A permitted resend has a new interest ID and may produce its own notice. Accepted interest history may recover both the original received event and the later acceptance event.
- Resolve only the current owner's Received or Sent entry after rechecking participant role, session, profile eligibility and current visibility. Show current state for accepted requests; keep stale/withdrawn history generic and offer no automatic read or replacement target. Never include contact values, consent proofs or private profile details in notification records.
- Use the existing React, NestJS, PostgreSQL and Prisma monolith. No email, SMS, WebSockets, paid service or infrastructure change is approved. Preserve `wivah_dev`; use clean local `wivah_dev_v2` because the original database has a known checksum warning. Do not alter published migrations.

## 2027-01-02 — Member review notifications (APPROVED FOR LOCAL IMPLEMENTATION)

- Approved in-app notifications for profile approval, changes requested, rejection, and successful correction resubmission.
- Approved the header bell and unread count, recent dropdown, All and Unread inbox filters, individual and bulk read actions, retained history, and secure navigation to the relevant owned profile section.
- Approved responsive desktop and mobile behavior in the existing Wivah design system. Mobile bell opens the full inbox.
- Delivery stays in the existing React, NestJS, PostgreSQL and Prisma monolith. Email, SMS, WebSockets and additional infrastructure are excluded.
- Interest, guardian and contact-change event producers remain separate implementation slices.
- Hosted authentication verification and infrastructure migration remain paused. Implementation is local and does not authorize commit, push, deploy or archive.
- The owner confirmed post-commit delivery and restart recovery from persistent review history. Integrate the base member-notifications requirements before merging the separate contact-change requirements. Retain the shared history and enforce event-specific access at navigation time.

## 2027-01-02 — Local authentication checkpoint and infrastructure pause

- Continue local MVP work within the zero infrastructure budget. Retain the existing Vercel configuration and Worker source. Oracle migration awaits Always Free capacity. Commercial hosting eligibility and hosted acceptance remain open.
- Retain the expanded Prisma reader and credential-version checks during rollback. Use the tested write pause described in IMPLEMENTATION_STATUS.md. Keep require-email-otp-registration open until its release gates pass.
- Hold branch publication until read-only evidence confirms a push cannot trigger deployment or infrastructure changes. Independent feature work requires owner approval.

## 2026-12-31 — Verified email registration and member password access (APPROVED)

- New member registration requires a six-digit email OTP with a five-minute expiry. Successful verification grants a single-use signup proof that expires after ten minutes. Password creation follows email verification. Mobile remains optional and SMS verification is deferred.
- New password creation, enrollment and reset use 10–128 Unicode code points after NFC normalization. No uppercase, number or symbol classes are required. This is an approved MVP trade-off against the 15-character single-factor recommendation, supported by Argon2id hashing, common-password checks and server-side throttling. Review the minimum before a broader launch.
- Returning members use email and password. Password recovery requires a verified email OTP and a single-use proof expiring after ten minutes. Recovery never creates a session. Successful reset revokes prior sessions.
- Authenticated members may add and verify their email on the original account. Preserve existing IDs, credentials, sessions, profiles, roles, verification evidence, visibility and consent. Do not auto-merge accounts or promote unverified contacts.
- Failed OTP verification is limited to ten attempts per normalized email and fifty per client IP in a rolling fifteen-minute window. Both limits are configurable and shared across challenges. Resending does not reset either budget.
- Locked-out legacy members without verified email receive no authentication bypass. Support must establish identity through an independently approved procedure before changing account access or contact details. No support procedure may rely on an unverified contact or expose private member data.
- Keep the React frontend, NestJS modular monolith, Prisma/PostgreSQL, Resend and Vercel architecture. No paid plan upgrade, SMS provider or separate authentication service is approved.
- This decision supersedes the 2026-12-13 OTP-only and 2026-12-17 interim password signup/login decisions for new registrations and supported member access. It does not authorize Phase 4 or Phase 5 deployment work.
- Recorded from the owner's explicit approval during implementation of OpenSpec change `require-email-otp-registration`. See the change proposal and design for implementation details and release gates.

## 2026-12-29 — Express interest pilot limits (APPROVED)

- Only active profile owners may send or respond to interests for their own approved, mutually visible profiles.
- Limit each sender to three new interests in any rolling 24-hour period. Enforce this server-side across devices.
- After withdrawing an interest, the sender must wait 72 hours before sending again to that same profile. The recipient may initiate during the wait, and the original sender may respond.
- At this stage, interest acceptance did not reveal contacts. Superseded by the mutual contact sharing decision below.

## 2026-12-29 — Mutual contact sharing after interest acceptance (APPROVED)

- When a sender sends an interest, they consent to reveal their saved contact values if the recipient accepts. The recipient sees their own saved values before choosing **Accept & share contact details**. Acceptance then permits both participants to view each other's available values.
- Share whichever account contacts exist: email, mobile, or both. The login method does not limit disclosure. The local pilot does not require verification and does not show verification labels.
- For interests sent or accepted before this decision, each participant must separately preview and agree before either side can view contacts. Existing acceptance alone is not consent.
- Only the two eligible participants may retrieve contacts through a dedicated private, uncached API response. Search, profile summaries and sent/received list payloads continue omitting contact values. Messaging remains outside MVP.
- Consent applies to the member's current account contacts for the accepted interest. A later email or mobile update is visible to the other participant automatically without fresh consent. Notify the other participant that the contact details changed.

## 2026-12-29 — Contact-change notification integration (APPROVED FOR NOTIFICATIONS BACKLOG)

- Ongoing consent continues to expose the current email and/or mobile after account contact updates.
- Notify the other participant when those details change, under active bilateral consent. The notice must not include actual contact values.
- Track implementation and acceptance scenarios in the [contact change notifications OpenSpec backlog](../openspec/changes/contact-change-notifications/proposal.md). This behavior remains unimplemented until that change is delivered and verified.

## 2026-12-29 — Phone number sharing after mutual interest (RESOLVED)

- Resolved by the approved mutual contact sharing decision above. Both participants must agree for legacy interests, and contact access is limited to the pair.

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

## 2026-12-17 — Interim password registration; OTP parked (APPROVED)

- The first registration step accepts one identifier: email or mobile number. New users continue to account setup with a password; returning users log in with that identifier and password.
- Do not send or require OTP in the interim registration/login flow. Mark supplied contact identifiers unverified until the future OTP flow verifies ownership.
- Do not expose a public contact-existence lookup. Use a neutral login prompt and generic duplicate-registration/authentication responses.
- Do not use unverified email/mobile for password recovery or claim contact ownership. Password recovery before OTP support is available remains an open decision.
- Preserve a future requirement to support OTP delivery to both email and mobile/SMS. Resend remains selected for email; SMS provider and future OTP use cases remain open.
- This decision supersedes the earlier OTP-required signup/login behavior for the interim flow. Details: `07-authentication/Authentication_Decisions_v1.0.md` and `07-authentication/Authentication_Session_Specification_v1.0.md`.

## 2026-12-17 — Local test accounts for the password signup pilot (APPROVED)

- Run the pilot using fictitious accounts in the local `wivah_dev` PostgreSQL database. Save successful test signups and private profile drafts there, and use fresh identifiers for password signup.
- Treat existing OTP accounts as local test data. Preserve them and their drafts. Review recovery and any transition for real OTP accounts before a public rollout.
- Allow local pilot accounts to sign in, see their saved display name on the dashboard, and read or edit their own private profile draft. Profile publishing, member interactions, and password recovery are deferred from the pilot.
- Historical pilot navigation decision: show unavailable dashboard sidebar items with a Coming soon label. Dashboard and My Profile were the active sidebar links for pilot accounts. This navigation decision was superseded on 2026-12-19 below.
- Approved local password rules: 5–128 Unicode code points, NFC normalization, spaces and paste allowed, no required character classes, and a local common-password blocklist. Store salted Argon2id hashes with initial settings of 19 MiB, 2 iterations, and parallelism 1.
- For production, recommend 15 characters for password-only sign-in or at least 8 when sign-in requires an independent second factor. Confirm the policy before rollout. [NIST password guidance](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwords)
- Approved pilot limits per rolling 15 minutes: registration 5 per identifier and 20 per IP; login 10 per identifier and 50 per IP. Throttled requests return a generic `429` and `Retry-After`.

## 2026-12-17 — Profile basics during signup (APPROVED)

- Collect profile display name, gender and date of birth on the signup page. Ask for a gender description when self-described is selected. Apply the profile specification's adult eligibility and privacy rules.
- Create a private profile draft when signup succeeds. Use its display name in the signed-in dashboard header. Keep `/dashboard` as the destination and defer the rest of profile onboarding.

## 2026-12-17 — Fixed OTP for local testing only (APPROVED)

- While the currently implemented OTP screen is still being used locally, allow the fixed test code `000000` only when `NODE_ENV=development` and `LOCAL_DEV_OTP_ENABLED=true`.
- Restrict OTP request, resend and verify using this override to the configured web origin and loopback connections. Skip email delivery for local requests. Show the hint in Vite development builds when the API reports the override is active.
- This is a local testing shortcut, not the interim registration policy. Disable/remove it when switching to the no-OTP password flow; production OTP must use generated codes and real delivery.

## 2026-12-19 — Shared UI typography and accessibility baseline (APPROVED)

- Preserve the Wivaah visual identity: Playfair Display for display headings, Inter for interface text, burgundy primary actions, and cream surfaces.
- Adopt the `unify-ui-typography-accessibility` OpenSpec proposal's shared type scale and semantic design tokens across all existing public, account, member, and preview pages.
- Set product readability floors of 16 CSS px for body and form values, 14 px for labels and buttons, and 12 px for secondary information; use 1.5 minimum body line height. These are Wivaah design standards, not claims about WCAG minimum font sizes.
- Use WCAG 2.2 AA relevant checks for text and non-text contrast, keyboard interaction, focus, labels/feedback, text resize/spacing, and reflow. Do not present this scoped verification as full-site certification.
- Keep existing routes, authentication, privacy projections, demo labels, and deferred features unchanged. OTP remains parked.
- Full implementation scope and acceptance scenarios: [`unify-ui-typography-accessibility`](../openspec/changes/unify-ui-typography-accessibility/proposal.md).

## 2026-12-19 — Signed-in dashboard and public discovery (APPROVED)

- Replace the pilot sidebar placeholders with exactly three working destinations: Dashboard, Discover Matches, and My Profile. Use the approved `member-dashboard-discovery` mockup and shared member layout.
- The dashboard shows saved primary-profile progress and up to three eligible public Bride summaries. Discover Matches supports Bride/Groom, age, city, profession/education, and paging. Both flows use the existing public projection and remain read-only.
- Keep the local password pilot restrictions. OTP, profile publishing, recommendations/ranking, interests, shortlists, contact exchange, and other member interactions remain deferred at this baseline.
- Keep `/demo/dashboard` and `/demo/profiles` separate from signed-in account data. Production public discoverability still requires the approved-photo eligibility work from the photo operations milestone.
- OpenSpec plan and acceptance cases: [`member-dashboard-discovery`](../openspec/changes/member-dashboard-discovery/proposal.md).

## 2026-12-15 — Email OTP signup experience (APPROVED; superseded for interim flow on 2026-12-17)

- Signup collects email only; the user enters a six-digit OTP before account activation.
- After successful registration verification, route to the current member dashboard at `/dashboard`.
- The current dashboard is a sample-data preview. Profile setup/onboarding after verification is deferred and must be decided as a later flow.
- Email OTP is the only MVP authentication channel; mobile/SMS remains deferred as recorded in the authentication decisions.
- Full authentication requirements and policy: `07-authentication/Authentication_Decisions_v1.0.md` and `07-authentication/Authentication_Session_Specification_v1.0.md`.

## 2026-12-15 — Local dashboard demo access (APPROVED; unchanged)

- Keep the sample dashboard preview separate from real account registration; it creates no account or session.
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

## 2026-12-29 — Preference-based recommendation eligibility and field mapping (APPROVED)

- Required preferences apply in both directions. A pair is eligible only when both members' Required criteria can be confirmed against approved, published profile data. Flexible preferences rank candidates for the viewing member.
- Recommendations require both profiles to be active, approved and published. Both members must have saved partner preferences. Clearing all active criteria removes recommendation eligibility.
- Suppress a successfully viewed profile for 30 days. Suppress current shortlist entries and profiles with pending or accepted interests. Retain view records only for the 30-day suppression window, then delete them.
- Partner preference edits save independently of profile review. Existing preferred-height bounds remain private and do not affect recommendations until the owner selects Required or Preferred.
- Preserve age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5 and height 5. Include missing approved profile facts through reviewed revisions with section visibility enforced in both directions. Map categories to fields in the approved profile field specification and apply the privacy matrix. Add structured preference fields for mother tongue, lifestyle and family criteria where the existing profile preference contract has no values. Do not infer sensitive data or expose reverse preferences, private facts or exclusion reasons.

## 2026-12-29 — Recommendation verification follow-up (IMPLEMENTED)

- Keep frontend preference choices aligned with server validation, including approved `OTHER` and `PREFER_NOT_TO_SAY` values. Location choices accept country, state and city specificity; every populated level must match, any listed choice may satisfy the criterion, and legacy city-only settings remain supported.
- Reuse warm weighted scores only while candidate revision, saved preference version and section visibility still match. Always recheck eligibility, both directions of Required preferences, current interaction/view exclusions and current privacy projection. Preserve freshness-boundary expiry and the approved nine weights.

## 2026-12-13 — India-only reference data (Approved)

- Wivaah MVP scope is India-only; international location catalogues and GeoNames are out of scope.
- Location hierarchy: India → State/UT → District → Sub-district → Locality; PIN code remains separate.
- LGD selected as primary administrative-location source direction, subject to access/reuse verification.
- Religion, community, education and profession are Wivaah-managed; Census of India material is the starting language/mother-tongue reference and the catalogue is not limited to the 22 Scheduled Languages.
- Admin-managed catalogues; users may submit missing-value requests. `Other` is available, but unreviewed free text is not a canonical structured value.
- Optional hierarchies: Religion → Community → optional Sub-community; Education level → Qualification; Industry → Profession.
- Full specification: `10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`.
- Still open: source access/licence verification, PIN-code source verification, initial catalogue curation and detailed implementation contracts.


## 2026-12-13 — Email-only OTP for MVP (historical; superseded for interim flow on 2026-12-17)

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
- Approved upload limits remain JPEG/PNG/WebP, 5 MB per image and 10 photos per profile (superseded on 2026-12-28).
- Separate processing states (`UPLOADING`, `PROCESSING`, `READY`, `FAILED`, `EXPIRED`) from moderation states (`PENDING_REVIEW`, `APPROVED`, `REJECTED`, `REMOVED`).
- Processing generates a resized display image and thumbnail; retry processing up to three times.
- Single `ADMIN` role manually approves or rejects using the six-point checklist; rejection requires a reason and all decisions are audited.
- Public photo preview requires both approval and per-photo owner opt-in. At least one approved photo is required before public discovery, but public-preview opt-in is not required for that eligibility check.
- Incomplete uploads expire after 24 hours; a daily idempotent job removes their R2 objects and updates records. This does not approve a general retention/deletion schedule, which remains deferred.
- Full specification: `11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.

## 2026-12-20 — Private member shortlists in the local pilot (APPROVED)

- Add Shortlisted as the fourth signed-in member destination. A member may save or remove an eligible public profile from the dashboard preview, Discover Matches, or the member summary, then revisit it in Shortlisted.
- Allow signed-in fictional local password-pilot accounts to save while their own private profile draft is incomplete. Preserve the existing loopback and session restrictions; do not enable this exception for a broader rollout.
- A save is private to the account. It does not notify or contact the candidate, express interest, publish a profile, or reveal contact information. Show only the current permitted public summary; if it becomes ineligible, show a generic removable unavailable entry.
- Real-user shortlist eligibility when contact details are unverified remains open before production rollout. See [`member-shortlists`](../openspec/changes/member-shortlists/proposal.md).

## 2026-12-24 — Profile submission journey and phased implementation (APPROVED; FIRST SLICE IMPLEMENTED LOCALLY)

- Preserve the reviewed Wivaah visual direction and existing shared typography, color, spacing, and accessibility rules for the profile workflow.
- Member journey: sign in → Dashboard → My Profile draft → review the submission preview → submit for review → see a pending-review status. Keep **Save draft** distinct from **Review & submit**; saving alone does not submit, approve, publish, or make a profile discoverable.
- The review screen shows the submitted details and privacy notice before the member confirms. Submission uses the existing required-field and adult-eligibility rules; optional fields and photos are not required to submit.
- The initial submission slice ended when the signed-in member's revision was safely recorded as pending approval and the member could read that status after refresh or sign-in. Admin decisions and member-only discovery were added in the local pilot recorded below.
- The submitted revision is read-only while pending review. A member cannot edit or withdraw it in this first slice; any later change to that rule needs a separate decision.
- Admin review was added in the local pilot recorded below: an `ADMIN` can approve, request changes with a reason, or reject with a reason; the member sees the decision and any feedback. Approval publishes the reviewed revision to signed-in members only. Photo moderation remains a separate check.
- **Still open:** members cannot withdraw or edit a revision while pending review; a resubmission journey needs a separate decision. Production admin MFA is still required before any hosted admin access. Guest discovery remains `PUBLIC` only and must follow photo eligibility rules. Contact information remains private in every case.
- The profile submission UI and API are implemented locally under the `member-profile-submission` OpenSpec change. Admin review and feedback are implemented locally under `local-admin-profile-review`; see `IMPLEMENTATION_STATUS.md` for verification and working-copy status.

## 2026-12-24 — Local administrator review pilot (APPROVED; IMPLEMENTED LOCALLY)

- Use one manually provisioned local `ADMIN` account for MVP profile review. Admin authentication is password-only in this pilot, with an adaptive password hash and server-side admin-scoped sessions. This exception is restricted to development and loopback access; production admin MFA remains required.
- The admin may inspect submitted revisions and approve, request changes, or reject. Non-approval decisions require a reason. Decisions are transactional and auditable, and an admin cannot review their own profile.
- Approval publishes the exact submitted revision to signed-in members only (`REGISTERED_USERS`). Guest discovery remains limited to `PUBLIC`; rejected, pending, private, and draft profiles remain unavailable to other members.
- Admin provisioning needs the project owner to run the interactive local command and choose a unique password. Photo moderation, MFA, admin recovery, guest publication, and hosted admin access remain outside this pilot.
- The local MVP admin password minimum is 5 characters (maximum 128). The interactive provisioning command can replace the hash for the same active admin email to recover from a mismatched local password; it still refuses a second admin and is unavailable outside local development.
- See [`Local_Admin_Pilot_Setup.md`](08-admin/Local_Admin_Pilot_Setup.md) and the [`local-admin-profile-review` OpenSpec change](../openspec/changes/local-admin-profile-review/proposal.md).

## 2026-12-25 — Member correction and resubmission deferred (superseded 2026-12-26)

- Keep the proposed journey for a later change: after an admin requests changes with a reason, the member can review that feedback, edit a new draft revision, preview it, and resubmit it for review. Preserve the previously reviewed revision and its decision history.
- The product owner chose to prioritize the bride/groom member profile and discovery experience first. Do not implement this resubmission journey in the current member-profile improvement work.
- Whether rejected profiles may be resubmitted and whether pending submissions may be withdrawn or edited remain open decisions.

## 2026-12-25 — Contextual member profile editor and saved preview (APPROVED)

- Organize My Profile into Basic information, Physical details, Location, Education & career, About me, and Partner preferences. Keep this section navigation inside My Profile; retain the existing top-level member destinations.
- Keep the existing six required profile details as the only submission blockers. Signup provides display name, gender, and date of birth, so a new account starts at 3/6. Conditional explanations remain required when the selected gender or marital status needs one. All other fields in this change are optional.
- Add only personal height and preferred minimum/maximum height. Store positive whole-centimetre integers; when both preferred bounds exist, maximum must be at least minimum. Do not enforce a product-specific height range until one is approved. Preferences remain private and do not affect match ranking or eligibility.
- Provide a separate **Preview as a member** view based on the owner’s latest saved revision. Do not include unsaved edits, exact birth date, account contact details, or height/preferences. Preview is owner-only, private/no-store, and never submits or publishes a profile. Keep it separate from **Review & submit**.
- Keep pending/approved/changes-requested/rejected revisions read-only in this pilot. Profile photos, photo uploads, matching/ranking changes, and correction/resubmission remain separate work.

## 2026-12-26 — Sequence for remaining MVP work (PLANNING PRIORITY)

- The product owner wants the remaining work recorded and handled one feature at a time: (1) member corrections and resubmission, (2) real profile photos, (3) express interest, (4) preference-based recommendations, (5) guardian access and notifications, and (6) launch readiness.
- For each feature, first review requirements, design the flow and UI where applicable, agree on open decisions, then implement and verify before moving to the next. Track details and status in `IMPLEMENTATION_STATUS.md`.
- This sequencing does not approve unresolved behavior. OTP remains parked for now; contact exchange and messaging remain outside the agreed MVP scope.

## 2026-12-26 — Member corrections and resubmission (APPROVED)

- When an admin selects **Changes requested**, the member can review the latest feedback and explicitly choose **Make corrections**. Starting corrections creates one new private draft revision from the reviewed revision; it does not alter the reviewed revision or its decision history.
- The member edits and previews the correction draft with the existing My Profile editor, then uses **Review corrections** and **Resubmit for review**. A successful resubmission moves the new revision to `PENDING_APPROVAL`, keeps the profile private, and makes that revision read-only until the next admin decision.
- Starting the correction action again after a correction draft exists returns that same draft, preserving member edits. Only the owner can see the feedback and correction draft.
- The admin queue labels a corrected submission as a resubmission. Admin review shows the immediately previous reviewed revision and its change-request reason alongside current and previous facts. Existing approval, another change request, and rejection decisions apply to the current pending revision and retain earlier decisions.
- Rejected profiles remain non-resubmittable in this slice. Editing or withdrawing a pending submission is also out of scope. No profile schema migration is planned because existing revision numbering and decision relations support this flow; PostgreSQL behavior still needs verification.

2026-12-28 — Only Self-described requires gender description. Preserve prior reviewer feedback and explain applicability separately.

## 2026-12-28 — Photo visibility and search (interim)

- Keep otherwise eligible profiles in search when the viewer cannot see any photos. Show initials in that case. Public discovery still requires at least one approved photo. Guest previews require explicit consent for each approved photo.
- **Revisit during photo privacy design:** Should members have a “Hide all photos from signed-in members” control while remaining searchable? Until decided, use the existing access rules for eligible signed-in members.

## 2026-12-28 — Profile photo limit (APPROVED)

- Each profile may have up to 5 photos in total, including the primary photo. Each JPEG, PNG or WebP image may be up to 5 MB.

## 2026-12-30 — Member Looking For defaults and recommendation eligibility (APPROVED)

- Members choose and confirm Bride or Groom as a private Looking For setting. A clear suggestion may be preselected but requires confirmation. With no saved choice or clear suggestion, show “Select Bride or Groom” and do not start a default category search. Manual category searches remain available and do not confirm a choice.
- Member Dashboard preview, Discover Matches defaults and personalized recommendation eligibility respect the saved category. An empty category remains selected. No automatic category fallback occurs. A confirmed Looking For choice alone does not satisfy the existing requirement for active partner criteria. Show “Complete Partner Preferences” and retain the current criteria eligibility gate.
- Recommendation pairs require compatible confirmed choices in both directions before scoring or serving cached results. Keep the existing privacy projection, Required and Preferred criteria semantics, exclusions, freshness behavior and scoring weights. The choice remains owner-only and is excluded from public summaries and explanations.
## 2027-01-02 — Interest activity notifications (APPROVED FOR LOCAL IMPLEMENTATION)

- Approved in-app notifications for an eligible received interest and an accepted interest, using the existing notification bell, inbox, unread count, read actions and retained history.
- Approved exact Received/Sent interest navigation with a fresh access and status check. Keep notification content generic and preserve existing contact-consent checks.
- Suppress a received-interest notice when the interest is already withdrawn or declined during recovery. Keep a previously delivered generic notice in history when the interest later closes; opening it shows a safe unavailable state.
- Reuse durable interest rows, stable interest IDs, uniqueness constraints and bounded read-time recovery. Keep events in the existing React, NestJS, PostgreSQL and Prisma monolith with no new service or paid provider.
- The original local wivah_dev database is retained. New local development and migration verification use clean wivah_dev_v2.
