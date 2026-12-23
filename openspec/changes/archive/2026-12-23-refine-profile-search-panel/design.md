# Design

## Context

The public landing page and member Discover Matches already render the shared `GuestSearchForm`. The member page supplies a reset callback; the landing page currently does not. Desktop CSS allocates a dedicated action column, where Search and Clear filters stack. Existing shared controls, design tokens, filter meanings, URL state, and API behavior remain the source of truth.

## Goals / Non-Goals

**Goals:**

- Present both search actions as a compact, aligned group beside the filters on wide layouts.
- Provide the same reset behavior on public and member discovery pages.
- Preserve accessible button semantics, focus styling, minimum target size, and narrow-screen reflow.

**Non-Goals:**

- Change search criteria, query/API contracts, pagination behavior, profile visibility, or typography/color tokens.
- Add new search controls, dependencies, or persistent state.

## Decisions

- Keep `GuestSearchForm` as the shared owner of action layout and disabled-state logic. This prevents the landing and member pages from drifting.
- Keep action presentation in CSS using the existing grid and design tokens. At desktop widths, use two action columns aligned to the filter controls; at constrained widths, allow the group to wrap or stack with the form’s existing responsive grid.
- Use the existing reset callback for both pages. The public page resets applied filters and page to their initial values; the member page returns to its existing default URL state. This avoids changing API semantics.
- Keep Clear filters visible and disabled when all filters equal the defaults or while a search is busy. This keeps the panel geometry stable and makes the action discoverable; hiding it would cause layout shifts, and leaving it active at defaults would imply a change that cannot occur.
- Preserve the current default values: Bride, Any age, and empty city and profession-or-education fields.

## Risks / Trade-offs

- [The action group may compete with long field labels at intermediate widths] → Let the action group wrap/stack at the existing responsive breakpoint and verify at desktop, tablet, and 320 CSS px.
- [A reset could clear controls without refreshing results] → Route reset through each page’s existing search-state handler and verify both applied results and controls return to defaults.

## Migration Plan

No data migration or API rollout is required. Deploy the frontend change with the existing component and styles. Revert the component callback and action-layout changes if a rollback is needed.
