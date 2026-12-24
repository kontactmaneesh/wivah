# Spec Delta

## MODIFIED Requirements

### Requirement: Pilot access is limited to member home, public discovery and own private draft

The local pilot SHALL give a signed-in test member access to the dashboard, read-only public profile discovery, their own private draft, and submission of that draft for review. The owner SHALL be able to view their own pending submission. The pilot SHALL exclude profile publication, member interactions, and password recovery.

#### Scenario: Pilot navigation offers only implemented destinations
- **WHEN** a signed-in pilot member opens the member area
- **THEN** Dashboard, Discover Matches, and My Profile are working destinations, and deferred destinations are omitted

#### Scenario: Pilot member browses public summaries
- **WHEN** a signed-in pilot member opens Discover Matches or a public summary
- **THEN** only approved, published public-projection data is shown and the flow remains read-only

#### Scenario: An unverified pilot member edits their own draft
- **WHEN** a pilot member with an unverified contact signs in and saves changes to their private draft
- **THEN** the system saves the changes and loads the member's saved display name on the dashboard

#### Scenario: A pilot member submits their own eligible draft
- **WHEN** an eligible signed-in pilot member reviews and confirms their own saved draft
- **THEN** the profile enters pending review and remains private, and its owner can view the submitted content after signing in again

#### Scenario: A pilot member attempts an action outside the allowed scope
- **WHEN** a pilot member tries to access another member's private profile, publish their profile, use member interactions, or recover their password
- **THEN** the system does not grant access, change public or interaction state, or start recovery
