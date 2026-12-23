# Tasks

## 1. Shared Search Actions

- [x] 1.1 Update `GuestSearchForm` to detect when all filters match the approved defaults and disable Clear filters in that state or while searching; verify the native disabled state is driven by both conditions.
- [x] 1.2 Wire the landing page reset callback to restore the default filters and first result page; verify the callback updates applied filters and pagination state.
- [x] 1.3 Keep member Discover Matches reset behavior aligned with the shared form; verify reset builds the default URL state with page one and the shared form resets its controls.

## 2. Responsive Layout and Review

- [x] 2.1 Update shared search-panel styles so Search and Clear filters align side by side with filter controls at wide widths and wrap or stack at constrained widths; verify both buttons remain at least 44 CSS px tall.
- [ ] 2.2 Review landing and member discovery at desktop, tablet, and 320 CSS px; verify labels, focus indicators, disabled-state semantics, and actions remain visible without horizontal scrolling.
- [x] 2.3 Run the web build and `git diff --check`; verify no API or database files changed and report any browser checks that could not be completed.

## Workflow follow-up

- Archive the change after implementation review and verification are complete.
