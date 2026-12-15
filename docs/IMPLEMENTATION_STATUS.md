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

## Still to verify locally

- Real Resend email delivery and the full OTP journey have not yet been verified because Resend credentials and webhook configuration are not set up.
- The profile/revision migration has not yet been applied locally. The checked-in SQL was generated from the before/after Prisma schemas and matches the schema diff; Docker access from this session was denied, so database-backed endpoint behavior remains unverified.

## Implemented locally, not yet pushed

- Added profile, revision, and section-visibility Prisma models with approval/publication state and a checked-in migration.
- Prisma schema validation passed; the migration still needs to be applied once local PostgreSQL is running.
- Added anonymous `GET /api/v1/profiles/search` and `GET /api/v1/profiles/:profileId/public` endpoints. Search supports required Bride/Groom category, inclusive age bounds, city, broad profession/education keyword, and pagination. Both routes enforce approved + published + public profile eligibility and project only publicly visible fields. Exact DOB, account data, and photos are excluded.
- Documented the implemented guest-search query parameters and response projection in `docs/04-api/ADD.md`.
- Added an idempotent, local-only Prisma seed script for six fictional approved/public profiles (three Bride, three Groom), and documented its command in `README.md`. It refuses production and non-local database hosts. The records have not been inserted yet because the profile migration has not been applied in this session.
- Replaced the landing-page hero’s remote stock image with a local asset based on the brighter couple image supplied in chat.
- API build, Prisma schema validation, and `git diff --check` passed for this local change.

## Pending product decisions to revisit

- Pending review before broader public launch: guest-search discoverability for public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender.

## Next steps

1. Start local PostgreSQL and apply the profile/revision migration.
2. Run `npm run db:seed --workspace=@wivah/api` to insert the local demo profiles, then verify guest search and public summaries against PostgreSQL.
3. Connect the landing-page guest search and profile-summary UI to these API routes.
4. Build the separate email authentication UI and configure local Resend/OTP secrets before end-to-end email verification.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
