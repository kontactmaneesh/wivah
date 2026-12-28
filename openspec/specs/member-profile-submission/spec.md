# member-profile-submission Specification

## Purpose

Let an eligible signed-in member review a saved private profile revision and submit it for human review, while keeping the submission private and its pending state visible to its owner.

## Requirements

### Requirement: Member can review the saved draft before submission
The system SHALL provide an owner-only, read-only review of the saved draft and a separate confirmation action. It SHALL make clear that submission requests review and does not publish the profile.

#### Scenario: Open review
- **WHEN** an authenticated owner opens Review & submit for an editable draft
- **THEN** the review shows the saved revision, required profile facts, and any missing requirements without exposing private contact data to another user

#### Scenario: Unsaved edits exist
- **WHEN** the editor contains changes that have not been saved
- **THEN** the interface prevents submitting those changes silently and asks the member to save or discard them before reviewing the saved revision

#### Scenario: Member cancels review
- **WHEN** the member leaves the review without confirming
- **THEN** the profile remains an editable private draft and no submission time is recorded

### Requirement: Only an eligible owned draft can be submitted
The system SHALL validate ownership, current draft state, required fields, conditional explanations, and adult eligibility at submission time. Optional fields and photos SHALL not be required for this first submission stage.

#### Scenario: Eligible submission
- **WHEN** an authenticated owner confirms submission of the latest saved draft that meets the required rules
- **THEN** the profile and submitted revision enter pending review together and receive a submission time

#### Scenario: Incomplete or invalid draft
- **WHEN** a required field or conditional explanation is missing, or the subject is not an adult
- **THEN** submission is rejected with actionable validation feedback and the profile stays a private editable draft

#### Scenario: Another member or expired session attempts submission
- **WHEN** a caller does not own the profile or lacks a valid member session
- **THEN** submission is denied without disclosing or changing that profile

#### Scenario: Duplicate or stale submission
- **WHEN** the profile is already pending, no longer a draft, or the confirmed revision is no longer the saved revision
- **THEN** no second transition occurs and the member receives a state or stale-review response requiring refresh

### Requirement: Pending submissions remain private and readable by their owner
The system SHALL let the owner view the submitted revision, pending status, and submission time after refresh or sign-in. It SHALL prevent edits to that revision while review is pending and SHALL not make submission alone eligible for discovery.

#### Scenario: Owner returns after submission
- **WHEN** the owner returns to My Profile after submission, refresh, or a later sign-in
- **THEN** the saved submitted facts and Pending review status appear in a read-only view with no Save draft or Submit action

#### Scenario: Owner attempts to edit pending content
- **WHEN** the owner sends a draft update for a pending profile
- **THEN** the update is rejected and the submitted revision remains unchanged

#### Scenario: Guest or another member searches or opens a summary
- **WHEN** a profile has been submitted but has not been approved and published
- **THEN** it is absent from public search, dashboard previews, and public summaries, and its private fields remain unavailable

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
