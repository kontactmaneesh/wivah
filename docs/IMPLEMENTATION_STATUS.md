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
- Local PostgreSQL container was started and the checked-in migrations were applied successfully.
- API build, Prisma schema validation, and `git diff --check` passed for the authentication implementation.

## Still to verify locally

- Real Resend email delivery and the full OTP journey have not yet been verified because Resend credentials and webhook configuration are not set up.

## Implemented locally, not yet pushed

- Public landing page at `/`, sample-data search for Bride/Groom and approved guest filters, public profile summary route, and links to the dashboard and separate login/register placeholders.
- Landing UI is split into reusable header, hero, search form, profile card/grid, and informational-section components; search filters and profile types are separated from presentation.
- OTP entry is not included in the landing page; profile search is sample data and is not connected to the backend yet.
- Web build and `git diff --check` passed for this implementation.

## Pending product decisions to revisit

- Pending review before broader public launch: guest-search discoverability for public profiles with `NON_BINARY`, `SELF_DESCRIBED`, or `PREFER_NOT_TO_SAY` gender.

## Next steps

1. Review the landing page in the browser and adjust any visual details you want changed.
2. Add or connect the anonymous public-search and profile-summary APIs, enforcing the documented privacy projection.
3. Build the separate email authentication UI and configure local Resend/OTP secrets before end-to-end email verification.

## Tracking rule

Update this page when a milestone is completed. Move work to **Completed and pushed** only after its commit has reached the shared branch. Keep local implementation and verification status separate so nobody mistakes unpushed work for shared work.
