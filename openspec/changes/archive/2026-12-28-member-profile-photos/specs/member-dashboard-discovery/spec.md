## ADDED Requirements

### Requirement: Discovery respects photo visibility
Public discovery SHALL require an approved photo on the published revision independently of guest consent. All cards and summaries SHALL enforce viewer permissions and serve only approved derivatives through short-lived links.

#### Scenario: Guest and member see different photos
- **WHEN** only the second approved photo permits guest preview
- **THEN** guests see that photo and eligible signed-in members see the permitted primary and approved gallery on detail

#### Scenario: Viewer has no permitted image
- **WHEN** an otherwise eligible profile has approved photos but none visible to the viewer
- **THEN** the profile remains searchable with initials across results, summaries and shortlists

#### Scenario: Last approved image removed
- **WHEN** the published revision loses its last approved image
- **THEN** public discovery excludes it and profile submission remains available without photos
