## MODIFIED Requirements

### Requirement: Member navigation connects the three destinations

Signed-in members SHALL have consistent Dashboard, Discover Matches Shortlisted, Interests, My Profile and Partner Preferences navigation, with the current destination identified and account sign-out reachable. Deferred menu destinations SHALL be omitted from these member pages. The development demo SHALL remain isolated from signed-in account data.

#### Scenario: Navigating the member area
- **WHEN** the member follows any member navigation link or returns from a profile summary
- **THEN** the corresponding member page opens with the same navigation and account header, and the current destination is identifiable

#### Scenario: Session no longer valid
- **WHEN** a signed-out member opens a member page or the server session check fails with an authentication or authorization rejection while navigating, refreshing, searching or opening a summary
- **THEN** the member is directed to sign in, with no private profile information exposed

#### Scenario: Session service unavailable
- **WHEN** the server session check fails due to a network or service error
- **THEN** the member sees a retryable error without rendering private content or being treated as successfully authenticated

#### Scenario: Find the private editor
- **WHEN** a member uses desktop navigation or opens the mobile menu
- **THEN** Partner Preferences appears immediately below My Profile and opens the shared editor with the destination identified

## ADDED Requirements

### Requirement: Dashboard provides personalized entry and results
The dashboard SHALL place Set preferences between Profile completion and Explore approved profiles before setup. With active settings and an active approved published viewer profile it SHALL replace this prompt with Recommended matches and Edit preferences. Both actions SHALL open the same private editor. Public browsing SHALL retain its own filters, order and availability.

#### Scenario: First setup and return
- **WHEN** the member saves valid preferences from the dashboard
- **THEN** the dashboard returns focus to the refreshed recommendation section with authorized cards, Why this match, shortlist and profile actions and a way to view all recommendations

#### Scenario: No fresh matches
- **WHEN** all eligible profiles were recently viewed
- **THEN** the member sees links to Discover Matches and Shortlisted
- **AND** if no eligible profiles meet requirements the member can edit preferences without automatic relaxation or disclosure of another person's criteria

#### Scenario: Failed load
- **WHEN** the recommendation service fails
- **THEN** the member sees a retry action, can still browse public profiles and sees no sample or stale private results

#### Scenario: Mobile editor
- **WHEN** a member edits on a narrow screen using a keyboard
- **THEN** the full-screen editor provides reachable save and cancel controls, visible focus and announced errors and restores focus on return
