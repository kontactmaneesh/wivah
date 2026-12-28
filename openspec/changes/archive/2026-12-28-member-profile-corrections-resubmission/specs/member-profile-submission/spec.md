# Spec Delta

## ADDED Requirements

### Requirement: Owner can start a correction after changes are requested
The system SHALL let the authenticated owner of a `CHANGES_REQUESTED` profile create one new private editable revision based on the reviewed facts. It SHALL retain the previously submitted revision and the administrator's written decision unchanged. Other statuses SHALL not grant this action.

#### Scenario: Start correction
- **WHEN** the owner selects Make corrections after an administrator requests changes
- **THEN** My Profile shows the reason and a new editable private draft carrying the prior submitted facts, while the earlier revision and decision remain available in history

#### Scenario: Repeated correction request
- **WHEN** the owner repeats Make corrections after a correction draft already exists
- **THEN** the existing correction draft is returned without creating another revision or losing saved edits

#### Scenario: Ineligible or unauthorized correction
- **WHEN** a non-owner, expired session, or owner of a pending, approved, or rejected profile attempts Make corrections
- **THEN** the request is denied without exposing or changing the profile

### Requirement: Owner can review and resubmit a saved correction
The system SHALL let the owner review the latest saved correction and prior feedback before a separate confirmation. It SHALL apply the same required-field, conditional-explanation, adult-eligibility, ownership, and stale-revision checks as an initial submission. Resubmission SHALL not publish the profile.

#### Scenario: Resubmit valid correction
- **WHEN** the owner confirms the latest saved eligible correction revision
- **THEN** that revision becomes pending review with a new submission time and the profile remains private and undiscoverable

#### Scenario: Unsaved or invalid correction
- **WHEN** the editor has unsaved changes or the correction fails submission validation
- **THEN** the interface prevents confirmation, identifies the necessary save or correction, and leaves the profile in its private editable state

#### Scenario: Stale or duplicate confirmation
- **WHEN** the confirmed revision is no longer latest or the profile is no longer an editable draft
- **THEN** no additional submission occurs and the owner is asked to refresh the current state

#### Scenario: Owner returns while resubmission is pending
- **WHEN** the owner refreshes or signs in again after resubmitting
- **THEN** My Profile shows the new submitted revision and Pending review status without edit or withdraw controls

### Requirement: Correction history remains private and durable
The system SHALL retain each submitted revision and review decision as a distinct historical record. The owner SHALL see applicable feedback for their own profile; only authorized administrators SHALL see the full review history. Discovery SHALL never expose correction drafts, pending revisions, or feedback.

#### Scenario: Multiple review rounds
- **WHEN** an administrator requests another correction on a resubmitted revision
- **THEN** the owner can begin another new private correction revision while all earlier submissions and decisions remain unchanged

#### Scenario: Other member requests history
- **WHEN** a guest or another member requests a correction draft, decision reason, or previous submitted revision
- **THEN** the request is denied and no history is returned
