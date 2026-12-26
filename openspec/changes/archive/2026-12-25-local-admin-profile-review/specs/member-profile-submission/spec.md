# Spec Delta

## ADDED Requirements

### Requirement: Owner sees the review decision
The owner SHALL see the current review status, decision time, and applicable written feedback for their own submitted revision after refresh or later sign-in. Approval SHALL identify member-only visibility; a negative decision SHALL not imply publication or automatic edit permission.

#### Scenario: Approved submission
- **WHEN** the owner returns after an admin approves their submitted revision
- **THEN** My Profile shows Approved and explains that its permitted summary is visible to signed-in local test members

#### Scenario: Changes requested or rejected
- **WHEN** the owner returns after an admin requests changes or rejects the submission
- **THEN** My Profile shows the corresponding status and written reason without presenting the profile as discoverable

#### Scenario: Another member asks for decision details
- **WHEN** another member requests the owner's review history or feedback
- **THEN** the request is denied without exposing that information
