# Proposal

## Why

The shared profile search currently stacks Search and Clear filters in a narrow action column, which makes the panel taller and separates its primary action from the filter controls. Aligning the actions in a clear, responsive row will make guest and member discovery easier to scan and operate while keeping the approved Wivah typography and accessibility baseline.

## What Changes

- Align the Search and Clear filters actions side by side on wide layouts, at the same control height as the filters.
- Keep the two actions responsive: allow them to wrap or stack when the available width is too narrow, without horizontal page scrolling.
- Make Clear filters reset Bride, Any age, and blank City and Profession or Education values; keep the control visible and disable it when the form already has those defaults or a search is in progress.
- Apply the shared search-panel behavior consistently on the public landing page and member Discover Matches page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-dashboard-discovery`: Specify shared search action layout and reset behavior on member Discover Matches.
- `accessible-ui-presentation`: Specify responsive, keyboard-accessible layout for shared search actions on public and member discovery pages.

## Impact

- Affects the shared React `GuestSearchForm` and its CSS on the landing and member discovery pages.
- No API, database, authentication, profile privacy, or dependency changes.
- Follows the approved typography and accessibility baseline in `docs/DECISION_LOG.md` (2026-12-19), the shared UI rules in `docs/02-architecture/UI_Design_System.md`, and the existing Bride/age/city/profession-or-education search decisions.
- No unresolved product decisions identified for this layout refinement.
