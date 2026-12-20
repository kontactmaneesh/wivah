# Design

## Context

See [proposal.md](proposal.md) for the motivation and scope. The local seed in `apps/api/prisma/seed.mjs` currently upserts six synthetic approved/public profiles (three per category) with deterministic IDs derived from each profile's array index. The web discovery UI requests eight results per page. Fixture portraits are explicitly mapped for the existing six records; other public cards use the initials fallback.

## Goals / Non-Goals

**Goals:** Extend the existing repeatable local seed with six additional Bride and six additional Groom profiles; make each category exceed the web page size; keep synthetic data distinct, representative, and safe to reseed; provide a distinct, clearly labeled AI sample portrait for every added fixture.

**Non-Goals:** Change search behavior or page size, store photos in profile records or the API, change privacy eligibility, introduce data migrations, or add these fixtures to any hosted/production environment.

## Decisions

### Extend the existing seed and preserve its guards

Add the 12 records to the current `demoProfiles` input and use the same upsert transaction and local-only protections. The current helper derives IDs from an array index, so store an explicit stable seed index on each fixture and have the seed use that value; assign 7 through 18 to the new entries. Do not derive identity from current array order. Use stable unique `example.test` emails and profile keys. Rerunning the seed must update these rows rather than duplicate them, and reordering entries must not change their IDs.

**Alternative considered:** Continue deriving each new record's ID solely from array position, or add a separate seed script. Position-only IDs are easy to shift accidentally and can create duplicate profile rows for an already seeded email if entries are reordered. Reusing the existing local seed with explicit indices matches the current workflow and gives browser reviewers one documented command. Tests that need non-public/private or inactive profiles should continue using disposable controlled fixtures rather than contaminating the public browse dataset.

### Keep the public dataset balanced and visually varied

Add six WOMAN and six MAN profiles. Choose ages across the current search range and varied city, profession, and education values so the existing Bride/Groom, age, city and broad keyword filters can be exercised. Include ordinary and longer display names/job titles for card wrapping. Set the existing public fixture visibility fields in the same way as current seed rows. Add local static AI-generated illustrative portraits for the twelve new IDs in the existing portrait map; do not add photo fields to the API/database or suggest that these are member photos. Reuse the existing card, summary and accessible AI sample label behavior.

**Alternative considered:** Add ten profiles, split five and five. That would result in exactly eight per category and still leave pagination unexercised. The agreed 12 additions produce nine per category, yielding eight results on page one and one on page two with the current UI page size.

### Verify repeatability and actual discovery behavior

Use a local database only. Run the seed twice and confirm there remain 18 demo profile records (nine per category), then query the API with the frontend page size to confirm the expected page counts, stable non-overlapping IDs, and representative filters. Review both categories in the browser and confirm all twelve new portraits load, are labeled as AI sample images, and their long text remains readable. Do not alter non-demo accounts or use production data.

## Risks / Trade-offs

- The seed's category field is derived from profile gender and the public API currently exposes only Bride/Groom categories → keep fixture gender values consistent with those categories; do not use this data addition to decide broader gender discoverability.
- New local rows may look like real approved profiles → retain clearly synthetic names and `example.test` identities, document that they are fixtures, and preserve the production photo-moderation release prerequisite.
- Existing frontend portrait mappings depend on the six original fixed IDs → preserve those IDs and add stable mappings and distinct assets for all twelve additions.

## Migration Plan

No schema migration is required. On a local development database, apply the updated seed; it upserts the 18 fictional profiles. To roll back, remove only the twelve new seed records by their stable `demo.*@example.test` identities or revert the seed change and clean those exact fixture users and their related rows. Never delete or reset the full local database for this change.
