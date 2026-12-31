# Proposal

## Why
Signed-in members see Bride by default even when seeking a groom. A private confirmed choice can align browsing and mutual recommendations across sessions.

## What Changes
- Add explicit Bride or Groom confirmation and independent edits.
- Replace fixed member defaults with the saved category and allow temporary searches.
- Require mutual confirmation before ranking, including existing accounts.
- Preselect a clear suggestion for confirmation. Otherwise show “Select Bride or Groom” until the member chooses a category. Keep the saved category even with zero results.
- Show “Complete Partner Preferences” when confirmation is the only saved preference.

## Capabilities
### New Capabilities

### Modified Capabilities
- `member-dashboard-discovery`: Preview, search and reset defaults.
- `member-recommendations`: Private confirmation and reciprocal eligibility.

## Impact
React member screens, NestJS profiles API, OpenAPI, Prisma migration and snapshot refresh. Extend [existing decisions](../../../docs/DECISION_LOG.md) on privacy and matching with the agreed confirmation policy. No open product decisions.
