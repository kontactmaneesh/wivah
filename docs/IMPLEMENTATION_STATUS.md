# Implementation Status

Last updated: 2026-12-15
Working branch: `dev`

Use this page to keep the implementation state clear. **Pushed** means the work is in the shared GitHub branch. **Local** means it exists only in the current working copy and still needs review and a commit/push.

## Completed and pushed

- Monorepo scaffold for the React web app, NestJS API, shared package, and project documentation (`da2081f`).
- Member dashboard preview using sample data (`57336c0`).
- Local PostgreSQL and Prisma setup, foundation schema, and OTP/email-outbox persistence (`a426dfa`).
- Resend delivery adapter, email outbox/webhook handling, and OTP request, resend, and verify endpoints (`ea83fc1`).
- Public landing page and guest discovery requirements, including privacy-safe access rules (`f8d9d99`).
- Refined landing-page MVP decisions: Bride/Groom-only guest filter, separate OTP flow, temporary imagery, and documented follow-up for other gender values (`f8fe368`).
- Component-based public landing page, sample-data guest search, and public profile summary route (`9c2b685`).
- Local PostgreSQL container was started and the checked-in migrations were applied successfully.
- API build, Prisma schema validation, and `git diff --check` passed for the authentication implementation.
- Profile/revision/visibility schema and migration, anonymous public search and summary endpoints, fictional local seed script, and landing hero image update (`28e0c36`). API build, Prisma validation, seed syntax check, and whitespace checks passed.
- Connected landing-page guest search and **View Summary** to the public APIs; added API-backed Bride/Groom, age, city, and keyword filters with loading, error, empty, and pagination states. Added six labeled AI-generated portraits for fixed demo IDs, updated local API configuration guidance, and documented the feature (`f297474`). Web build and `git diff --check` passed.

## Still to verify locally

- Real Resend email delivery and the full OTP journey are deferred until a sender domain and Resend credentials are available. OTP remains required for real-user authentication.
- Visually review the signup and OTP screens in the browser, including narrow/mobile layouts and loading/error states.
- Visually review the connected guest flow in a browser, including loading, empty, error, pagination, and responsive states.

## Implemented locally, not yet pushed

- Replaced the placeholder signup/login pages with an email-only form and six-digit OTP verification step.
- Connected request, resend, and verify actions to the existing API; added the 60-second resend countdown, code input validation, accessible status/error messages, and credentialed verification requests for the HttpOnly session cookie.
- Successful registration or login routes to the current `/dashboard`; profile setup remains deferred per the approved MVP decision.
- Fixed the OTP request failure caused by Prisma trying to decode PostgreSQL advisory-lock `void` results; all auth, email-delivery, and webhook lock paths now return a Prisma-supported value.
- Generated the local OTP HMAC and email-outbox encryption secrets in the ignored `apps/api/.env` file; Resend API key and sender address still need to be configured before delivery can be verified.
- Added a local-only `/demo/dashboard` preview entry from login/signup. It displays a clear demo notice, creates no user/session, and redirects away in production; real authentication remains email OTP.
- Dashboard **View profile** now opens a responsive detail dialog for the selected sample match, showing its portrait, age, city, profession, education, preference alignment, and match reasons. The dialog labels the content as sample data; it is not yet connected to a recommendations/profile API.
- Web production build and `git diff --check` passed. End-to-end delivery remains blocked on local Resend configuration.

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

1. Review guest-search filters and signup/OTP screens in the browser, including loading, error, and responsive states; fix any issues found.
2. Decide the next member-profile scope (draft creation/editing and how it connects to the dashboard); profile setup remains deferred until approved.
3. Configure Resend and verify real-user OTP delivery when a sender domain is available.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
