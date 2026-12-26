# Proposal

## Why

The local profile seed currently contains three Bride and three Groom profiles, which is enough for basic card and filter checks but too small to exercise the current eight-results-per-page UI on either category. A larger, varied fictional dataset will make manual review of search, paging, and card layouts more representative without changing production behavior.

## What Changes

- Add 12 fictional local public-profile fixtures: six Bride and six Groom, bringing each category to nine profiles.
- Vary ages, cities, professions, education values, and display-name lengths so existing filters and responsive cards can be reviewed with less repetitive data.
- Keep the seed safe to rerun and restricted to local development, following its current production and database-host guards.
- Add a distinct, local AI-generated illustrative portrait for each of the twelve additional profiles while leaving the six existing portrait mappings unchanged. Clearly label every illustrative image as an AI sample, not a member photo.
- Document the resulting local fixture coverage and the seed command where appropriate.

## Capabilities

### New Capabilities

None. This change adds local development data only and introduces no new application behavior.

### Modified Capabilities

None. Existing public-search and privacy behavior is unchanged.

This change opts out of a spec delta because the fixtures are development data, not a product capability.

## Impact

- `apps/api/prisma/seed.mjs`: add idempotent fictional profiles using the existing local-only seed path.
- `apps/web/src/features/landing/illustrativePortraits.ts` and `apps/web/public/images/demo-profiles/`: map the twelve new stable fixture IDs to distinct AI-generated sample portraits.
- `docs/IMPLEMENTATION_STATUS.md` and README/local development guidance: record the fixture count and what it enables reviewers to check.
- No API contract, Prisma schema, migration, application route, or production data change is planned.
- Existing discovery rules remain authoritative: public search still returns only profiles eligible under the server-side public projection. Fixture records are synthetic and are not evidence of production photo-moderation eligibility.
