# Design

## Context
MemberDiscoverPage and MemberDashboardPage reuse guest defaults. Signed-in discovery explicitly specifies Bride. Existing preference records lack confirmation.

## Goals / Non-Goals
Unify signed-in defaults and mutual matching. Keep guest search, public visibility rules and all nine weights intact.

## Decisions
- Add nullable lookingFor (BRIDE/GROOM) and confirmedAt to Prisma PartnerPreference. Null means unconfirmed. Deploy additive migration first, preserve legacy rows without backfill. Resolve suggestions from existing profile category (Bride → Groom, Groom → Bride), never from account names. Explicit choice wins.
- Extend owner-only /api/v1 preference reads and add a dedicated PUT for confirmation. Validate category and expected version, support first insert and retries. Merge only choice fields, bump version and invalidate recommendation generation atomically on change. Legacy preference writes preserve confirmation. Reject stale edits and reload before retry. Exclude from summaries, logs and explanations.
- Use published search category in both directions before scoring and on cached reads. Invalidate pre-release snapshots on deployment. Retain existing access, privacy, bilateral Required checks, exclusions, freshness and ranking.
- React shares owner state. Render a labelled radio group above Age, Suggested badge, privacy hint and Confirm and save. Confirmed card offers Change, Save changes and Cancel. Dashboard offers Confirm Groom/Bride or Select Bride or Groom. Preserve dirty criteria and announce errors and success. Refresh preview and recommendations after save.
- Resolve member browsing from explicit valid search URL, saved choice, then a preselected suggestion labelled Suggested that requires confirmation. With neither choice nor suggestion, show “Select Bride or Groom” and defer preview and search requests until selection. A manual search never confirms a choice. Keep the resolved category on empty results. Sidebar starts clean. Carry explicit category through summary return links. Wait for owner data before default search and offer retry on failure. Avoid account-wide browser storage.

- Keep the existing hasActivePreferences check for both parties. After confirmation, show “Complete Partner Preferences” linking to the editor when the viewer lacks active criteria. Continue browsing with the saved choice.

## Risks / Trade-offs
Confirmation reduces initial supply. Keep browsing available and distinguish confirmation prompts from empty results. Roll back UI first and retain columns and eligibility checks to protect confirmed settings. Confirm migration and snapshot invalidation on a test database.

## Open Questions
None.
