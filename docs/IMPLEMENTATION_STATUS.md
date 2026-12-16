# Implementation Status

Last updated: 2026-12-16
Working branch: `dev`

Use this page to keep the implementation state clear. **Pushed** means the work is in the shared GitHub branch. **Local** means it exists only in the current working copy and still needs review and a commit/push.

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

## Still to verify locally

- Real Resend email delivery and the full OTP journey are deferred until a sender domain and Resend credentials are available. OTP remains required for real-user authentication.
- Visually review the signup and OTP screens in the browser, including narrow/mobile layouts and loading/error states.
- Visually review guest-search filters in a browser, including loading, empty, error, pagination, and responsive states; the public summary click-through has been reviewed on desktop.

## Local-only configuration

- `apps/api/.env` is ignored by Git and contains local OTP secrets. Resend API credentials and a verified sender domain are not configured, so real email delivery remains deferred. Never commit `.env` or share its secret values.

## Implemented locally, not yet pushed

- Added authenticated member profile draft APIs: list profiles created by the signed-in user, create a private draft with an empty first revision, and update only that creator’s editable draft. Session expiry is enforced and profile writes require the configured web origin plus a double-submit CSRF token.
- Added a responsive member profile page linked from the dashboard. It supports basic information, location, education, career, headline and about-me fields; displays live required-field completion; and keeps profile data private until a separate submission/approval flow exists.
- Connected the dashboard profile completion card to the signed-in member’s first profile in the authenticated API flow. The local preview dashboard remains sample data and now links to the separate local mock profile editor.
- No database migration was needed; the existing profile/revision schema is used. API/web workspace builds passed. Browser editing with a verified session remains unverified because Resend is not configured.
- Added a development-only local Rahul Sharma mock profile preview for all ten sections in the Profile Field Specification. The profile draft is saved only to browser local storage and is not sent to the API; the dashboard demo links into it. Photo selection is preview-only. The mock route is not available in production builds.

## Verified locally

- Applied migration `20261215150000_profile_revision_visibility` to local `wivah_dev`; Prisma reported the schema is in sync.
- Ran `npm run db:seed --workspace=@wivah/api`; six fictional public profiles were inserted (three Bride, three Groom).
- Verified local guest search API responses: Bride and Groom each returned their three expected demo profiles; all six public-summary routes returned matching records; all six AI sample image URLs returned HTTP 200.
- Verified the local web app returned HTTP 200 and confirmed the card links and `/profiles/:profileId` route use the returned profile IDs.
- Reviewed both profile click flows in desktop Chrome: landing-page **View Summary** opened the selected API-backed public profile with its privacy notice, and dashboard **View profile** opened the selected sample profile in a centered dialog. The general guest-filter and signup/OTP browser review remains pending.
- Manually checked guest search: Bride search returned three profiles, Groom + Kochi returned one, and Bride + age 24–32 + `engineer` returned one.
- Manually checked a public-summary response; it returned only the public projection and did not include date of birth.
- Prisma Studio was started at `http://localhost:5555`; README and DDD now document how to open it and locate the profile tables.

## Pending product decisions to revisit

- Pending review before broader public launch: guest-search discoverability for public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender.
- Revisit whether new members should complete profile setup/onboarding after email verification. Current MVP decision is to send them to `/dashboard`; profile setup is deferred.

## Next steps

1. Review the local Rahul mock profile page in the browser, including all sections, draft save/reset, progress, and narrow layouts; fix any issues found.
2. Decide and implement real OTP authentication separately; then connect member drafts to the authenticated profile API and database rather than local mock storage.
3. Implement secure photo upload and moderation as a separate milestone, then define draft submission and approval behavior.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
