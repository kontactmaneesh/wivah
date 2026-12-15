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
- The landing-page guest search and public-summary UI still use sample content and need to be connected to the verified API routes.

## Verified locally

- Applied migration `20261215150000_profile_revision_visibility` to local `wivah_dev`; Prisma reported the schema is in sync.
- Ran `npm run db:seed --workspace=@wivah/api`; six fictional public profiles were inserted (three Bride, three Groom).
- Manually checked guest search: Bride search returned three profiles, Groom + Kochi returned one, and Bride + age 24–32 + `engineer` returned one.
- Manually checked a public-summary response; it returned only the public projection and did not include date of birth.
- Prisma Studio was started at `http://localhost:5555`; README and DDD now document how to open it and locate the profile tables.

## Pending product decisions to revisit

- Pending review before broader public launch: guest-search discoverability for public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender.

## Next steps

1. Connect the landing-page guest search and profile-summary UI to these API routes, replacing the sample content.
2. Review the guest flow in the browser, including loading, empty, and error states.
3. Build the separate email authentication UI and configure local Resend/OTP secrets before end-to-end email verification.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
