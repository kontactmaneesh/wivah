# Spec Delta

## ADDED Requirements

### Requirement: Members can clear discovery filters

The Discover Matches search form SHALL provide a Clear filters action that restores Bride, Any age, and blank city and profession-or-education values at page one. It SHALL be disabled when those defaults are already active or while a search is in progress.

#### Scenario: Member clears search filters
- **WHEN** the member activates Clear filters while any non-default filter is selected or entered
- **THEN** the form and results return to Bride, Any age, blank city, and blank profession-or-education values at the first result page

#### Scenario: Clear filters cannot change the current state
- **WHEN** the form already matches the defaults or a search is in progress
- **THEN** Clear filters is disabled and cannot alter the search state
