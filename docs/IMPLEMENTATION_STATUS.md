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

## Still to verify locally

- Real Resend email delivery and the full OTP journey have not yet been verified because Resend credentials and webhook configuration are not set up.
- Visually review the connected guest flow in a browser, including loading, empty, error, pagination, and responsive states.

## Implemented locally, not yet pushed

- Connected the landing-page search form to `GET /api/v1/profiles/search` and the **View Summary** page to `GET /api/v1/profiles/:profileId/public`.
- Replaced hard-coded guest profile filtering with server filters for Bride/Groom, age, city, and broad profession/education keyword; added loading, error, empty, and pagination states.
- Added six fictional AI-generated illustrative portraits for the fixed local demo profiles. The frontend maps them by demo profile ID and labels them “AI sample image”; public APIs remain photo-free, and every other profile uses initials.
- Documented `VITE_API_BASE_URL` and the API CORS origin pairing in `README.md`.
- Web production build and `git diff --check` passed with the illustrative portraits; the browser interaction flow still needs local visual review.

## Verified locally

- Applied migration `20261215150000_profile_revision_visibility` to local `wivah_dev`; Prisma reported the schema is in sync.
- Ran `npm run db:seed --workspace=@wivah/api`; six fictional public profiles were inserted (three Bride, three Groom).
- Verified local guest search API responses: Bride and Groom each returned their three expected demo profiles; all six public-summary routes returned matching records; all six AI sample image URLs returned HTTP 200.
- Verified the local web app returned HTTP 200 and confirmed the card links and `/profiles/:profileId` route use the returned profile IDs. A browser visual interaction review is still pending.
- Manually checked guest search: Bride search returned three profiles, Groom + Kochi returned one, and Bride + age 24–32 + `engineer` returned one.
- Manually checked a public-summary response; it returned only the public projection and did not include date of birth.
- Prisma Studio was started at `http://localhost:5555`; README and DDD now document how to open it and locate the profile tables.

## Pending product decisions to revisit

- Pending review before broader public launch: guest-search discoverability for public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender.

## Next steps

1. Complete a browser visual review of guest search and public summaries; fix any issues found.
2. Build the separate email authentication UI and configure local Resend/OTP secrets before end-to-end email verification.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
