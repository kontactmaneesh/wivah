# Spec Delta

## MODIFIED Requirements

### Requirement: Dashboard shows accurate profile progress

The dashboard SHALL use the saved primary profile display name, completion count and status. It SHALL combine the required-field progress and missing-field guidance in one card with one primary profile action. Optional improvements SHALL be identified separately from required fields.

#### Scenario: Newly registered member with incomplete draft
- **WHEN** the member has saved display name, gender and date of birth but no marital status, country code or city
- **THEN** the card shows 50%, 3 of 6 required fields completed, private draft status, and the three missing fields
- **AND** Continue My Profile opens the member's own draft

#### Scenario: Optional details and conditional requirements
- **WHEN** a member leaves education, career or About Me blank, or chooses a gender or marital status requiring explanation
- **THEN** optional omissions do not lower required-field completion, and missing conditional explanations prevent the associated required field from counting as complete

#### Scenario: Saved profile becomes complete
- **WHEN** the member saves all six required fields in an editable private draft and returns to the dashboard
- **THEN** it displays 100% and 6 of 6 required fields completed, preserves the actual private draft status, and offers Review & submit as its primary next action
- **AND** profile completion alone neither publishes nor submits the draft for approval

#### Scenario: No profile or unavailable profile data
- **WHEN** there is no saved primary profile, or the profile request fails
- **THEN** the former offers My Profile with an appropriate empty state and draft creation only where already permitted, and the latter shows a retryable error without invented progress

#### Scenario: The saved profile cannot be edited
- **WHEN** an authorized member's returned profile or revision is noneditable
- **THEN** the dashboard shows its actual status, including Pending review when applicable, and a View My Profile action without offering an unavailable edit or review action
- **AND** if the API returns no owner-readable revision, the dashboard marks progress as unavailable and uses a generic greeting instead of a fabricated name or zero-completion claim

#### Scenario: Member returns after submitting
- **WHEN** the member refreshes the dashboard or signs in again while the profile is pending review
- **THEN** Pending review and the saved profile identity are shown, with no claim that the profile is approved or discoverable
