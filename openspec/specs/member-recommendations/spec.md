# member-recommendations Specification

## Purpose

Help members find eligible profiles using private partner preferences and understand the evidence behind each suggestion.

## Requirements

### Requirement: Private preferences
Members SHALL choose Required or Preferred per populated criterion. Blank values SHALL impose no restriction. Only the authenticated owner SHALL read or update their settings. The independent save SHALL preserve profile approval state and allow edits during review.

#### Scenario: Save during review
- **WHEN** the owner saves a required age range and preferred location during review
- **THEN** reopening restores values and modes, recommendations refresh and the submitted public revision stays intact

#### Scenario: Invalid or unauthorized save
- **WHEN** a member submits inverted bounds, a populated criterion without a mode or an unauthorized profile identifier
- **THEN** the system rejects the write, preserves saved data and discloses no other member's settings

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

### Requirement: Weighted preference alignment
The system SHALL normalize alignment over comparable criteria, omit unknowns, add at most three freshness points and cap the score at 100. It SHALL show up to three strongest permitted matching reasons and describe alignment without predicting relationship success.

#### Scenario: Approved scoring weights
- **WHEN** the system compares all configured criteria
- **THEN** it uses age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5 and height 5

#### Scenario: Missing preferred data
- **WHEN** age matches, location differs, height is unavailable and these are the only settings with zero freshness
- **THEN** the base equals 100 × 20 / 35, coverage reads 2 of 3 compared and only age supports a reason

#### Scenario: Sparse evidence
- **WHEN** one out of nine configured categories can be compared and matches perfectly
- **THEN** the card leads with Limited information and details show 100% with 1 of 9 compared, distinguishable from 9 of 9

#### Scenario: Required location specificity
- **WHEN** a Required country/state/city choice is configured and a candidate has a different value at any populated level
- **THEN** the candidate is excluded, while a choice with less specificity compares only its populated levels

#### Scenario: Preferred location specificity
- **WHEN** one or more Preferred location choices are configured
- **THEN** the location category matches if any choice's populated country, state and city levels all match
- **AND** unavailable selected facts remain unknown and are omitted from flexible scoring

#### Scenario: No evidence or maximum score
- **WHEN** an eligible profile has no comparable categories
- **THEN** the card explains missing information and omits the percentage even with freshness
- **AND** a fully matching eligible profile with a freshness bonus displays at most 100%

#### Scenario: Either member clears preferences
- **WHEN** either member clears all active criteria or loses publication while a result is cached
- **THEN** the next request excludes that pair even if the earlier score was perfect

#### Scenario: Suppression expires
- **WHEN** exactly 30 days have elapsed since the last authorized open
- **THEN** the system deletes the pair’s view record and evaluates other exclusions independently

### Requirement: Personal recommendation history
The system SHALL suppress a successfully opened profile for the same viewer for 30 days from the most recent view, then delete the view record. It SHALL exclude current shortlist entries and profiles with pending or accepted interests in either direction. Manual discovery and authorized saved interactions SHALL remain accessible under their own rules.

#### Scenario: View boundary
- **WHEN** a member scrolls past a card or receives an access denial
- **THEN** no view is recorded
- **WHEN** the member successfully opens the profile
- **THEN** subsequent recommendation requests suppress it until exactly 30 days elapse, without affecting manual search or informing the owner

#### Scenario: Saved interaction
- **WHEN** an otherwise eligible profile is shortlisted or has a pending or accepted interest
- **THEN** fresh results omit it while the relevant authorized list remains usable
- **AND** removing the last exclusion restores eligibility subject to other rules

### Requirement: Timely recalculation
The service SHALL refresh after relevant profile or preference changes, invalidate affected cached results immediately, limit reuse to 15 minutes and run a nightly refresh independently of member requests.

#### Scenario: Change during cache lifetime
- **WHEN** a viewer changes a preferred city to required while earlier results are cached
- **THEN** the next load enforces the new requirement and an older refresh cannot overwrite newer results

#### Scenario: Nightly run fails
- **WHEN** a scheduled refresh fails without an interactive session
- **THEN** the failure is observable to operators and on-demand calculation remains available with current authorization
