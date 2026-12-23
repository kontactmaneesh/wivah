# Spec Delta

## ADDED Requirements

### Requirement: Shared profile search actions remain usable across viewport sizes

The public landing-page and member discovery search panels SHALL present Search and Clear filters as clearly distinguished, keyboard-operable actions using the shared control styles. At wide widths, the actions SHALL sit beside one another and align with the filter controls; when space is insufficient, they SHALL wrap or stack without clipping or horizontal page scrolling. Both actions SHALL retain a target height of at least 44 CSS px.

#### Scenario: User operates search actions with a keyboard
- **WHEN** a user tabs to Search or Clear filters on either discovery page
- **THEN** the action has a visible focus indicator and an accessible name, and the disabled Clear filters state is exposed semantically when the current filters are already at their defaults or a search is in progress

#### Scenario: Search panel reflows on a narrow screen
- **WHEN** a user views either discovery page at 320 CSS px wide or with enlarged text
- **THEN** the filter controls and Search and Clear filters actions wrap or stack, remain fully visible and operable, and cause no horizontal page scrolling
