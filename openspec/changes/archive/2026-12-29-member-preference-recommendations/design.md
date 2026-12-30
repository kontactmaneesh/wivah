# Design

## Context

See [proposal](proposal.md) and the [decision log](../../../docs/DECISION_LOG.md). MemberLayout and MemberDashboardPage serve real members. DashboardPage contains sample cards. ProfileDraftForm saves height bounds on ProfileRevision. The live schema has birth date, location, qualification, profession and height, with several other comparison categories missing. Public search already enforces a limited projection.

## Goals / Non-Goals

**Goals:** Provide one owner-controlled preference source, reproducible ranking and current access checks across dashboard and full list.

**Non-Goals:** Manual search reranking, automatic relaxation, success prediction, new contact rights, learning from clicks or a separate matching service.

## Decisions

### Approved product decisions

| Decision | Proposed behavior | Alternative and consequence |
| --- | --- | --- |
| Direction and unknowns | Both members' Required criteria apply. A missing required fact excludes the pair. Rank eligible pairs only for the viewer. | Viewer-only checks could recommend someone who fails the other member's stated requirement. |
| Profile readiness | Both members need active, approved and published profiles. Both need saved partner preferences with at least one populated criterion and explicit mode. Recheck both on every read, including cached pages. | Draft or pending facts must not affect another member's recommendations. |
| Saving | Preference settings save independently during profile review. Existing height bounds remain private and inactive until the owner chooses Required or Preferred. | Revision-bound settings delay preference updates until review. |
| Coverage | Count comparable categories out of the viewer's populated criteria. Below half coverage, lead with Limited information and place the percentage in details. | Sparse data can make a high percentage misleading. |
| History | Successful authorized detail opens start a 30-day suppression period. Suppress current shortlist entries and profiles with pending or accepted interests. Retain view history only as long as required for suppression. | These exclusions keep active or recently viewed profiles out of fresh recommendations. |
| Category availability | Implement the nine categories defined in the profile specification. Use the published revision and respect the privacy matrix. Missing criteria must not be inferred. | Existing structured profile fields support every approved category; several still need schema and editor work. |

### Approved field mapping

| Weight category | Preference value and comparison source | Privacy and implementation note |
| --- | --- | --- |
| Age 20 | `preferredAgeMin` / `preferredAgeMax` against calculated age from published `dateOfBirth` | Never return exact date of birth. |
| Location 15 | `preferredLocations` against published country/state/city and stable location references where available | Owners may set country-only, country/state, or country/state/city choices. Use validated profile text where no maintained location dataset exists; each populated level must match. |
| Religion and community 15 | `preferredReligions` / `preferredCommunities` against published religion/community references | Sensitive values stay out of cards and reasons unless section access permits them. |
| Education 10 | `preferredEducation` against published highest qualification and structured education values | Use the published revision only. |
| Profession and career 10 | `preferredProfessions` against published profession/occupation references | Do not compare employer or income in the MVP score. |
| Mother tongue 10 | Add `preferredMotherTongues` against published primary and selected mother-tongue references | Add structured catalogue relation and owner editor control. |
| Lifestyle 10 | Add `preferredLifestyle` selections for diet, smoking and alcohol against published enum values | These disclosures are private by default and never inferred. |
| Family preferences 5 | Add `preferredFamilyValues` and `preferredFamilyTypes` against published typed values | Exclude free-text family details and relatives' information. |
| Height 5 | Existing `preferredHeightMinCm` / `preferredHeightMaxCm` against published `heightCm` | Preserve legacy bounds. Require an explicit mode before applying them. |

Fields are compared server-side only when they are part of the approved published revision and permitted for recommendation matching under the privacy matrix. Check each direction using only facts visible to the evaluating member. Treat hidden or withheld facts as unknown. Exclude unknown Required comparisons and omit unknown Preferred comparisons. Do not reveal the value, the reverse preference or the reason for exclusion. Never add collection beyond the profile field specification without a separate product decision.

Location preferences are a list of structured choices with optional `countryCode`, `state` and `city`. At least one level must be populated. A choice matches only when every populated level equals the corresponding published profile fact; the category matches when any choice matches. A legacy list of city strings remains readable as city-only choices. Country codes use ISO 3166-1 alpha-2 and state/city text is trimmed and bounded by the existing profile field limits. No location provider or new catalogue is introduced.

### Missing profile facts

Apply the [field specification](../../../docs/05-profile-specification/Wivah_Profile_Field_Specification_v1.0.md) sections 4–10 and [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md) sections 2–3. Add optional revision fields for religion and dependent community, multiple mother tongues with at most one primary, dietPreference, smoking, alcohol, familyType and familyValues. Keep existing revisions empty where facts are absent. Use controlled references and the specified enums. Preserve values across corrections and moderate changes through publication. Religion/community, languages in that section, lifestyle and family require registered member opt-in and stay out of public projections. Keep height unavailable for comparison until access is permitted. Never derive disclosures from free text.

### Member journey

MemberLayout links to /member/partner-preferences after My Profile. My Profile reuses the same React editor inline to preserve unsaved sections. Set preferences and Edit preferences open a dashboard drawer with focus return, full screen on mobile. Route and drawer share validation and saved state. Cancel discards only editor changes. Explain that Required can reduce results. Clearing all settings restores setup. Show a loading state on save, preserve edits on failure and announce refreshed results. Keep View all matches distinct from manual Discover.

### Ownership and data flow

Use the NestJS matching module and existing session, owner, CSRF and access policies. Proposed /api/v1 operations: GET and PUT /member/partner-preferences, GET /member/recommendations with bounded pagination. Derive the viewer from the session. Validate modes, ranges and catalogue values server-side. Reject stale version writes with 409 and offer reload. Use private no-store HTTP responses. Avoid passing settings in URLs or logs.

React → matching module → authorized published revisions → exclusions → ranking → current privacy projection → cards. Reuse existing photo, shortlist and interest authorization. Return permitted summaries, comparison counts, nullable percentage and safe reasons. Never return reverse requirements or per-candidate exclusion diagnostics. Count authorized opens server-side through the shared detail path. Avoid counting previews, prefetches or retries as new intentional views.

Prefer a separate versioned settings record per profile over editing immutable revisions. Keep one last-view timestamp per viewer/candidate pair with indexed lookup and delete it after the 30-day suppression period. Use PostgreSQL for derived ordered IDs and score metadata to share work across instances. A warm read may reuse a weighted score only when candidate revision, preference version and section-visibility signature still match. Recheck active/approved/published eligibility, both parties' Required criteria, current shortlist/interest/view exclusions and the current privacy projection on every read. A changed or new candidate is rescored and the snapshot is rebuilt. Viewer visibility changes invalidate the payload; expiry remains bounded by 15 minutes and the next freshness boundary. Avoid caching rendered cards.

### Deterministic comparison

Use the viewer's populated comparable categories including satisfied Required values. Start with binary matches: inclusive ranges, any selected value within one list, all specified subconditions within a grouped category. Count a group once. If a comparison cannot be resolved, omit it from flexible scoring. Compute 100 × matched weight / comparable weight before rounding. With no denominator omit score and bonus. Apply +3, +2, +1 over the first three successive 24-hour periods after first publication, then zero. Cap at 100, round display to nearest integer. Sort by unrounded final score descending, then greater coverage, then stable profile ID. Put unscored profiles last. Explain the strongest matching categories by weight then specification order, excluding freshness. Use permitted derived age without revealing birth date.

### Refresh and failure handling

At pilot scale use a shared data generation for candidate eligibility changes and viewer versions for personal changes. Increment in the write transaction, evict affected results and rebuild on demand. Check versions before publishing a calculation and validate access again on reads. Bound cache expiry by 15 minutes and earlier suppression or freshness transitions. Recompute stale pages instead of mixing versions. Schedule one nightly run via a database claim with bounded batches and retry. Prefer on-demand recovery over serving expired or unauthorized cards.

## Risks / Trade-offs

- Private preferences can be inferred through repeated probing → use current authorization, generic empty states and request limits. Review bilateral inference risk before enabling it.
- Small pilot pool → distinguish exhausted results from restrictive filters and preserve manual browsing.
- Shared invalidation can trigger expensive rebuilds → measure query counts, batch comparisons and coalesce concurrent requests per viewer.
- Missing reference data → verify actual comparable fields and test sparse data before enabling percentages.

## Migration Plan

1. Add settings, history and derived results tables with Prisma migrations and indexes. Keep existing revision fields readable. Test upgrades with saved drafts, published revisions and pending edits.
2. Seed existing bounds from the owner's latest saved revision without activating ranking or inventing modes. Preserve original revisions. Switch all preference writers together and prevent stale draft saves from overwriting independent changes.
3. Enable for fictional pilot accounts after contract, migration, privacy and responsive checks. Verify cache invalidation and nightly execution before wider enablement.
4. For rollback disable personalized reads, scheduling and preference writes together. Restore public dashboard browsing. Preserve independent settings for recovery, reconcile any newer bounds before restoring legacy editing, and discard derived cache entries. Avoid destructive schema rollback.
