# Implementation Status

Last updated: 2026-12-22
Working branch: `dev`

Use this page to keep the implementation state clear. **Pushed** means the work is in the shared GitHub branch. **Local** means it exists only in the current working copy and still needs review and a commit/push.

## Implemented locally — reusable profile-list search and pagination

- Added authenticated server-side shortlist search across public display name, city, and profession only. Terms are trimmed, case-insensitive, partial matches; privacy-hidden fields are excluded before match counts and page selection. Shortlisted pages now contain a fixed 10 entries, with filtered totals in the API metadata.
- Added shared labeled search-field and pagination components. Guest and member discovery continue to use their existing category, age, city, and profession/education filters; their shared profile grid uses the common pagination. Shortlisted uses a single search over saved profiles, resets to page 1 when submitted or cleared, and preserves search/page in its URL and profile-summary return link.
- Updated the API guide and pilot OpenAPI contract. Added web regression checks for URL normalization and safe summary-return restoration, shared-control accessible semantics and focus styling, all three list consumers, and narrow viewport CSS reflow. `npm run test:ui --workspace=@wivah/web` passes all 4 checks, the web production build succeeds, and `git diff --check` passes. OpenSpec 2.4.2 was installed into a temporary directory (no project dependency change); strict validation passed for this change and all main specs.
- Browser review completed in local Chrome at 1440 px and 390 px for guest search, member discovery, and Shortlisted. All routes rendered their expected cards and reusable controls with no horizontal overflow; layouts reflowed from 4/3-column desktop grids to 2/1-column mobile grids. A fictional local account completed registration, saved a discovery profile, opened its summary, and returned to `/member/discover?category=BRIDE&page=2` with the list state preserved. Shortlisted rendered the saved profile at both widths. The local API and web services returned HTTP 200. The OpenSpec checklist is now 12/12; these checks were run against existing fictional demo data, not a >10 saved-profile volume.
- This implementation is local and uncommitted. The OpenSpec change is archived after all 12 tasks completed and its delta was synced to the main shortlist spec.

## Implemented locally — member shortlists

- The approved `member-shortlists` change adds a PostgreSQL `shortlists` association with a unique member/profile pair, authenticated add/list/remove/status API, and Save/Saved controls on dashboard preview, Discover Matches, and member public summaries. The fourth member destination, Shortlisted, shows current public summaries, a generic removable unavailable state, pagination, count, empty state, and retryable feedback. Guest browsing remains read-only. Saving is private and does not send an interest or notify the other member.
- Migration `20261220150000_member_shortlists` applied to local `wivah_dev`. Prisma validation, strict OpenSpec validation, API and web production builds, and `git diff --check` pass. `npm run test:shortlists --workspace=@wivah/api` exercises a disposable PostgreSQL database with two fictional accounts: idempotent save, ownership isolation, CSRF, pagination, invalid/own/private/inactive targets, unavailable projection, removal, invalid session, and sign-out. The existing password-pilot regression suite passes all six checks.
- Headless Chrome exercised dashboard → Discover Matches → failed save feedback → successful save → dashboard saved state → discovery saved state → member summary → Shortlisted → refresh → second-account isolation → remove → sign out. It also checked retry after a failed shortlist read and generic rendering when a saved profile is unavailable. Keyboard activation opened Shortlisted from a summary, its mobile navigation was active, a signed-out direct URL redirected to login, and guest cards had no save control. Shortlisted reflowed without horizontal overflow at 390 and 320 CSS px, and its AI sample portrait retained its label. The two fictional browser-test accounts and drafts were removed afterward.
- Follow-up API verification now signs the same fictional account out and back in, confirms its saved profile is still listed, then sets that session's `idleExpiresAt` to the past in a disposable database and confirms shortlist access and writes return HTTP 401. This covers the two previously unverified session-persistence and expiry checks.
- This work is local and uncommitted. Manual screen-reader review and production approved-photo behavior remain future validation; these browser checks are not a WCAG conformance claim. Real-user eligibility for unverified contacts, interests, contact exchange, and recommendations remain separate work. See the [OpenSpec checklist](../openspec/changes/member-shortlists/tasks.md).

## Local implementation in progress — member dashboard and public discovery

- The approved member experience is implemented locally on `dev`: a shared authenticated shell with Dashboard, Discover Matches, and My Profile; dashboard progress from the saved primary draft; public Bride/Groom search and public summary routes inside the member shell. OTP, profile publication, recommendations/personalized ranking, interests, shortlists, contact exchange, and photo upload/moderation remain outside this milestone.
- Member pages revalidate the session before rendering private content and before public search/summary requests. Public APIs retain their public field projection and now exclude profiles whose creator account is not active. Demo routes remain separate.
- The dashboard and editor share the six required-field completion predicates. Member summary/search links preserve their route and filters. The existing Playfair Display/Inter roles, semantic color tokens, focus treatment, and shared component styling are retained.
- API and web production builds, Prisma schema validation, `git diff --check`, and all six password-pilot regression checks pass. Both local services return HTTP 200. The OpenSpec implementation checklist is complete at 13/13; formal OpenSpec Verify and review remain separate follow-up steps.
- Headless Chrome checks cover guest Groom search and summary, the isolated Rahul demo pages, plus authenticated desktop/mobile routes, keyboard return from a summary, the mobile menu, profile form save/read-back, session rejection and service-error retry, sign-out, empty and failed searches with retry, filter clearing, pagination and preserved return filters, direct/refresh/not-found/failed summary states, and preview click-through. Preview tests include three seeded cards, one neutral-fallback card, zero cards, and a failed request while the private draft remains accessible.
- Production public discovery still requires approved-photo eligibility/moderation, which is not represented by the current public-profile photo model. AI fixture portraits remain explicitly labeled and are not member photographs.
- This work is local and uncommitted on `dev`; it has not been reviewed, committed, or pushed. Track implementation and remaining checks in the [OpenSpec checklist](../openspec/changes/member-dashboard-discovery/tasks.md).
- The local discovery seed now upserts 18 clearly fictional profiles (nine Bride and nine Groom) with stable explicit indices; the original six portrait-mapped IDs are unchanged. Each of the twelve added fixtures maps to its own local AI-generated sample portrait. Seeded twice against local PostgreSQL with exactly 18 fixture accounts/profiles and no duplicate IDs. API pagination returned 8 then 1 for each category; city and keyword filters returned the expected fixtures. Headless Chrome confirmed all eight first-page cards in both categories load portraits with AI sample labels; long card text fits and the 390 px page has no horizontal overflow. The pinned OpenSpec 2.4.1 CLI reports 4/4 tasks complete and strict validation passes. See the [archived fixture change checklist](../openspec/changes/archive/2026-12-20-expand-local-profile-fixtures/tasks.md) and README for the seed command and repeatable CLI commands. No API contract, schema, migration, or production configuration changed.
- Verification rerun on 2026-12-20: web/API build, Prisma validation, and `git diff --check` pass; the existing password-pilot regression suite passes all six checks. Both local servers returned HTTP 200. Public Bride, Groom, filtered Bride search, and invalid-age API requests returned the expected results (including HTTP 400 for the invalid age); a public summary returned the intended public fields without date of birth. Headless Chrome rendered the landing page and a public summary with the AI-image and privacy notices, and a direct signed-out dashboard URL resolved to the sign-in heading without rendering member content.
- A disposable fictional account was used for authenticated headless Chrome checks, then its account and draft were removed. Dashboard, My Profile, Discover Matches and member summary rendered at 1280 and 390 CSS px; dashboard also reflowed at 320 px. Their content left/right edges aligned after adding a stable scrollbar gutter. Computed dashboard hero/progress headings measured 44/24 px at 1280 and 32/24 px at 390/320; profile/discovery/summary page headings measured 36 px at 1280 and 28 px at 390. The profile editor now uses semantic palette and type roles. Dashboard progress matched server data at 0%, newly registered 50%, conditional 67%, and complete 100%; completion did not publish the draft. A Groom/Kochi member search and direct member summary with its return link also rendered. Member summary return links now accept only the approved dashboard or search route.
- A controlled fictional API fixture verified exclusion of inactive-account, draft, private, registered-only, unpublished and unapproved profiles; basic and location section restrictions; public career/education opt-in; and omission of exact birth date and email. The fixture was removed. Browser response fixtures verified a noneditable profile with no draft revision, no primary profile, one neutral fallback card, empty preview, and failed preview without touching stored member data.
- The implementation was compared with `dashboard-mockup.png`: it keeps the approved three-item shell, compact greeting, combined progress/action card and public Bride preview; cards reuse the existing vertical public card component, so their geometry differs from the mockup's horizontal cards. At 1280 and 390 CSS px the member route content edges and computed heading roles align; dashboard reflows at 320 px. A 200% root-font and text-spacing check at 390 px passed on all four member routes after fixing a completion-heading overflow with a long display name. Common text/control pairs measured at least 4.78:1 in the reviewed palette. Keyboard return and mobile menu behavior passed; the prior shared-UI verification covered blocked-font fallback, reduced motion, and focus behavior. Manual VoiceOver and native browser zoom remain unverified, so this is not a WCAG conformance claim.

## Local implementation in progress — shared UI typography and accessibility

- The scope and proposed type scale, route/state matrix, and accessibility scenarios in [`unify-ui-typography-accessibility`](../openspec/changes/unify-ui-typography-accessibility/proposal.md) were approved on 2026-12-19. The approved decision is recorded in `DECISION_LOG.md`.
- Implementation is in progress on `dev`. This is local work and has not been reviewed, committed, or pushed. Track task-level progress in the OpenSpec [task checklist](../openspec/changes/unify-ui-typography-accessibility/tasks.md).
- OTP remains parked; this presentation change preserves existing account and privacy behavior.
- Applied the shared type/color/control/focus tokens and reusable action, field, and feedback components across public, auth, dashboard, and profile pages. Added the UI design-system guide and links from the architecture docs and `AGENTS.md`.
- Reflowed the demo profile section navigation, footer controls, landing hero, trust badges, recommendation reasons, and profile form for narrow and enlarged-text layouts. Browser checks now pass at 1280/390/320 CSS px and with text-spacing overrides; the demo profile dialog passed focus, Escape, backdrop, and restoration checks. Details and limitations are in the OpenSpec [verification record](../openspec/changes/unify-ui-typography-accessibility/verification.md).
- Completed all 15 OpenSpec tasks locally. Live Chrome checks passed for fictional-account registration, signed-in dashboard, private profile save/read-back, save-error announcement, noneditable and empty profile states, sign-out, and signed-out profile access. The ten-section demo editor passed a database-backed save/reload/reset check; its original sample record was restored. A six-route accessibility-tree and keyboard spot check passed with blocked web fonts and reduced motion. The full build, six password-pilot API checks, and `git diff --check` passed. Manual VoiceOver and native browser zoom remain separate prelaunch QA; no full accessibility conformance is claimed.
- Added the missing OpenSpec Verify workflow to `.agents/skills/` using the pinned 2.4.1 CLI. Strict artifact validation passed. The [formal verification review](../openspec/changes/unify-ui-typography-accessibility/verification.md#openspec-verify-review-2026-12-19) records the remaining manual accessibility/contrast evidence and a shared-token cleanup suggestion; 15/15 checked tasks alone are not a full accessibility sign-off.
- Web production build and `git diff --check` pass. The API is currently running on port 3000; a host-side request to `/api/v1/health` returned HTTP 200. The earlier restricted browser-audit environment could not reach host localhost, so live account/database journey checks still need a browser run against the app on port 5173. This work is local and uncommitted.

## Completed and pushed

- Monorepo scaffold for the React web app, NestJS API, shared package, and project documentation (`da2081f`).
- Member dashboard preview using sample data (`57336c0`).
- Local PostgreSQL and Prisma setup, foundation schema, and OTP/email-outbox persistence (`a426dfa`).
- Resend delivery adapter, email outbox/webhook handling, and OTP request, resend, and verify endpoints (`ea83fc1`).
- Email OTP signup/login UI connected to the request, resend, and verify endpoints; verification routes members to the dashboard. The development-only demo dashboard route and Prisma advisory-lock compatibility fix were also pushed (`f8de376`).
- Public landing page and guest discovery requirements, including privacy-safe access rules (`f8d9d99`).
- Refined landing-page MVP decisions: Bride/Groom-only guest filter, separate OTP flow, temporary imagery, and documented follow-up for other gender values (`f8fe368`).
- Component-based public landing page, sample-data guest search, and public profile summary route (`9c2b685`).
- Local PostgreSQL container was started and the checked-in migrations were applied successfully.
- API build, Prisma schema validation, and `git diff --check` passed for the authentication implementation.
- Profile/revision/visibility schema and migration, anonymous public search and summary endpoints, fictional local seed script, and landing hero image update (`28e0c36`). API build, Prisma validation, seed syntax check, and whitespace checks passed.
- Connected landing-page guest search and **View Summary** to the public APIs; added API-backed Bride/Groom, age, city, and keyword filters with loading, error, empty, and pagination states. Added six labeled AI-generated portraits for fixed demo IDs, updated local API configuration guidance, and documented the feature (`f297474`). Web build and `git diff --check` passed.
- Dashboard **View profile** now opens a centered, responsive dialog for the selected sample match, with its portrait, profile facts, preference alignment, and match reasons. Verified the selected profile opens correctly in desktop Chrome (`578c943`).
- Initial member profile draft and local mock editor (`2362221`): added creator-authorized private draft APIs with session and CSRF checks, plus an authenticated editor for the database fields then supported. The first Rahul sample editor used browser storage; the follow-up below replaces that persistence with PostgreSQL. The Photos section remains filename preview only.

## Completed and pushed — local mock profile persistence (`cdd3cdd`)

- Replaced browser-only mock profile storage with a local API and PostgreSQL table. The dev-only `GET/PUT /api/v1/dev/mock-member/profile` endpoint persists all ten editor sections; it is guarded by development mode, an explicit enable flag, the configured web origin, and loopback-only Host/client checks. Applied migration `20261216120000_local_mock_profile_drafts` locally.
- The mock page and demo dashboard now load the saved draft from PostgreSQL. The first visit initializes the Rahul starter row; reset writes those starter values back to the local table. Photo selection remains preview-only.
- Verified the local mock endpoint read an empty state, wrote a fictional Rahul value, read it back with the same value, and removed that one verification row. Prisma validation, client generation, API/web builds, and `git diff --check` passed.
- Reviewed and exercised the implementation again: all 54 editor field keys are accepted by the API; GET/PUT/read-back succeeded; wrong-origin and unknown-field requests returned 403 and 400; the existing Rahul draft was restored after the write check. Prisma reports all migrations applied, and API/web builds plus `git diff --check` pass. The editor is disabled while its initial database load or save is in progress.

## Completed and pushed — signup profile basics (`5b119a1`)

- Signup now collects profile display name, gender and date of birth. Successful registration saves these fields in a private first revision alongside account and session creation. The dashboard loads the display name from the saved profile. **My Profile** opens the authenticated draft editor. The Rahul preview remains accessible through `/demo/dashboard` and `/demo/profiles`.
- This work uses the existing email OTP screen and profile tables. The proposed email or mobile with password flow is still pending.
- API and web builds passed. A local signup with a fictional account rejected an underage birth date, then created a session and returned the correct private profile to the dashboard API. The temporary records were removed after the check.
- Verified the signup in local Chrome, including invalid code feedback, dashboard name and initials, refresh persistence, and the header at 390 px. **My Profile** showed the saved fields, and a name edit appeared on the dashboard. Adding a second draft preserved the primary name. Confirmed the guest route cannot open the private draft and the Rahul demo still opens its own editor. Removed the fictional test accounts.

## OpenSpec pilot — merged into `dev`

- Set up OpenSpec 2.4.1 and repository-scoped Codex skills on `chore/openspec-pilot`. The first [proposal](../openspec/changes/interim-password-auth/proposal.md) drafts the email or mobile password signup plan, acceptance scenarios, transition design, and implementation checklist.
- Merged the pilot implementation (`3d804b1`) into `dev` from `chore/openspec-pilot`. All nine items in the [OpenSpec checklist](../openspec/changes/interim-password-auth/tasks.md) are complete.
- Implemented local email or mobile password signup and login on `chore/openspec-pilot` and applied migration `20261217160000_local_password_auth` to `wivah_dev`. Pilot members can see their dashboard name, edit their private draft, and sign out here or on all devices. Existing OTP test accounts remain intact.
- Verified both channels in local Chrome, including sign-out, login, refresh persistence, private draft edits, and the 390 px dashboard header. The temporary PostgreSQL integration suite also passed migration preservation, blocked/invalid passwords, duplicate concurrency, transaction rollback, rate limits, CSRF, session expiry, and logout. Fictional browser records and the temporary test database were removed.
- Reduced the local pilot password minimum to five characters. The signup form reads the limits from the API. Regression checks confirmed that a five-character password can register and sign in, while four-character and blocklisted passwords are rejected.
- The local pilot sidebar shows unavailable features as **Coming soon**. Verified in Chrome that all six placeholders are inactive, Dashboard and My Profile are the only live sidebar links, the mobile menu opens the saved draft, and demo navigation still works. The web build and six password pilot API checks passed.

## Still to verify locally

- Recovery and any transition for real OTP accounts remain future release decisions.
- For the current local OTP screen, enable `LOCAL_DEV_OTP_ENABLED=true` with `NODE_ENV=development`, restart the API, and request a fresh code. OTP routes using the override require loopback plus the configured web origin. The API skips email delivery and tells the Vite development screen to show `000000`. Remove this shortcut when the interim password flow replaces the current screen.
- Review recovery, password and throttle settings, and allowed features for accounts with unverified contacts before enabling real accounts.
- Future OTP delivery must support email and mobile/SMS. Resend is selected for email; choose an SMS provider and approve India DLT requirements, delivery operations and the future OTP use cases before enabling SMS.
- The existing OTP delivery flow still needs a verified sender domain and Resend credentials for live email verification.
- Review the narrow signup form, loading states, and live email delivery once Resend is configured.
- Visually review guest-search filters in a browser, including loading, empty, error, pagination, and responsive states; the public summary click-through has been reviewed on desktop.
- Perform a manual VoiceOver/screen-reader pass and a real 200% browser zoom check after the accessibility typography changes. Automated root text enlargement and text-spacing checks passed at 320 px, but do not replace these manual checks.

## Local-only configuration

- `apps/api/.env` is ignored by Git and contains local OTP secrets. Resend API credentials and a verified sender domain are not configured, so real email delivery remains deferred. Never commit `.env` or share its secret values.

## Verified locally

- Applied migration `20261215150000_profile_revision_visibility` to local `wivah_dev`; Prisma reported the schema is in sync.
- Ran `npm run db:seed --workspace=@wivah/api`; six fictional public profiles were inserted (three Bride, three Groom).
- Verified local guest search API responses: Bride and Groom each returned their three expected demo profiles; all six public-summary routes returned matching records; all six AI sample image URLs returned HTTP 200.
- Verified the local web app returned HTTP 200 and confirmed the card links and `/profiles/:profileId` route use the returned profile IDs.
- Reviewed both profile click flows in desktop Chrome: landing-page **View Summary** opened the selected API-backed public profile with its privacy notice, and dashboard **View profile** opened the selected sample profile in a centered dialog. The general guest-filter browser review remains pending.
- Manually checked guest search: Bride search returned three profiles, Groom + Kochi returned one, and Bride + age 24–32 + `engineer` returned one.
- Manually checked a public-summary response; it returned only the public projection and did not include date of birth.
- Prisma Studio was started at `http://localhost:5555`; README and DDD now document how to open it and locate the profile tables.

## Pending product decisions to revisit

- Pending review before broader public launch: guest-search discoverability for public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender.
- Revisit whether new members should complete profile setup/onboarding after registration. Current destination remains `/dashboard`; profile setup is deferred.
- Decide interim password recovery, password policy and limitations (if any) for accounts whose email/mobile is unverified.
- Choose an SMS provider and define the future OTP use cases/channel policy for both email and mobile/SMS.

## Next steps

1. Review the local Rahul mock profile page in the browser, including database-backed save/reset, progress refresh, and narrow layouts; fix any issues found.
2. Archive the completed password pilot in OpenSpec when ready to close the change.
3. After the password flow is reviewed, implement future OTP for email and mobile/SMS; Resend is selected for email, while SMS provider, OTP purposes and delivery operations need decisions first.
4. Implement secure photo upload and moderation as a separate milestone, then define draft submission and approval behavior.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
