# Spec Delta

## MODIFIED Requirements

### Requirement: Accessible structure and feedback
Each page SHALL provide a descriptive primary heading, logical subordinate headings, and meaningful landmarks. Form controls SHALL have programmatic labels; help and field errors SHALL be associated with the affected fields. Loading, save-in-progress, save success, and failure feedback SHALL be perceivable by sighted users and available to assistive technology without relying only on color. Busy and disabled controls SHALL expose their state.

#### Scenario: Invalid entry or failed save
- **WHEN** a user submits invalid data or saving fails
- **THEN** the error is announced, its relevant field is identifiable, entered values remain available, and the retry action is reachable

#### Scenario: Successful save or loading state
- **WHEN** profile data loads or a draft saves successfully
- **THEN** status feedback is perceivable without moving focus unexpectedly

#### Scenario: Looking For save is in progress
- **WHEN** a member confirms or changes Looking For and the save request is pending
- **THEN** the save action and a visible status communicate that the choice is being saved, assistive technology receives a polite status announcement, and focus does not move unexpectedly
