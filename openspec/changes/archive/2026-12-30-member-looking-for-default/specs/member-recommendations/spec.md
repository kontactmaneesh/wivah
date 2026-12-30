## MODIFIED Requirements

### Requirement: Eligible recommendations
Both members SHALL have active, approved and published profiles with active partner criteria beyond Looking For and current access. Each member SHALL explicitly confirm Looking For matching the other’s published category before scoring or serving cached matches. Both parties' Required criteria SHALL be confirmed before scoring. Flexible criteria SHALL rank for the viewer alone. Private settings and inaccessible facts SHALL stay out of explanations and responses.

#### Scenario: Confirmation without active criteria
- **WHEN** a member confirms Looking For with no other active criteria
- **THEN** the dashboard offers “Complete Partner Preferences” linking to the editor and uses the saved category for browsing
- **AND** the member remains ineligible in both directions until active criteria are saved

#### Scenario: Reverse requirement
- **WHEN** a viewer aged 32 meets their own search conditions but a candidate requires a partner aged 25–30
- **THEN** the candidate is excluded without exposing the reason or the candidate's settings

#### Scenario: Unavailable comparison
- **WHEN** a required fact cannot be confirmed from authorized data
- **THEN** the pair is ineligible, while an unavailable preferred fact alone would leave the candidate eligible

#### Scenario: Access revoked
- **WHEN** a cached profile is suspended, hidden, unpublished or loses photo access
- **THEN** the next response omits the inaccessible profile or photo and any explanation relying on newly hidden information


#### Scenario: Mutual choice
- **WHEN** a bride confirms Groom and a groom confirms Bride
- **THEN** both pass the category check subject to existing eligibility and suppression rules

#### Scenario: Missing or incompatible choice
- **WHEN** either choice is unconfirmed or incompatible after an edit
- **THEN** both directions exclude the pair immediately including cached pages without disclosing private reasons

## ADDED Requirements

### Requirement: Private Looking For confirmation
Members SHALL explicitly confirm Bride or Groom independently of other preferences. Only the owner SHALL read or edit this setting.

#### Scenario: First visit
- **WHEN** an existing or new member has no confirmation
- **THEN** Partner Preferences above Age and Dashboard preselect a labelled suggestion and request explicit confirmation when a clear suggestion exists
- **AND** otherwise both show “Select Bride or Groom” and require a selection before confirmation
- **AND** personalized results wait for confirmation while manual discovery remains available

#### Scenario: Save and change
- **WHEN** the owner confirms or explicitly changes the choice
- **THEN** both Dashboard sections and all matches refresh and the choice survives profile edits, unrelated saves and future sessions

#### Scenario: Cancel or failure
- **WHEN** the owner cancels or saving fails
- **THEN** the previous choice remains active and a failed save offers an accessible retry

#### Scenario: Unauthorized access
- **WHEN** another member requests or attempts to change this setting
- **THEN** access is denied and public summaries omit the choice
