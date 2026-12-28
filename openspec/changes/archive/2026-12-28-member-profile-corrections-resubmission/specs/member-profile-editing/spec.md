# Spec Delta

## MODIFIED Requirements

### Requirement: Profile lifecycle remains clear in the sectioned view
The sectioned My Profile page SHALL display the server-returned draft or review status. Pending and approved revisions SHALL remain read-only. A changes-requested profile SHALL offer an owner-only correction action, and a successful resubmission SHALL not be described as publication. Rejected profiles SHALL remain read-only in this change.

#### Scenario: Owner returns while pending
- **WHEN** the owner returns after submitting a profile for review
- **THEN** My Profile shows Pending review and the submitted revision without editable fields or Save draft

#### Scenario: Owner returns after a decision
- **WHEN** the owner returns after approval, changes requested, or rejection
- **THEN** My Profile shows the server-returned decision status and available feedback; only Changes requested offers Make corrections

#### Scenario: Owner edits a correction draft
- **WHEN** the owner starts corrections and navigates among My Profile sections
- **THEN** the new private draft is editable using the existing sections, required-progress display, and Save draft action

#### Scenario: Owner reviews corrections
- **WHEN** the owner opens Review corrections from an eligible saved correction draft
- **THEN** the saved revision and administrator's prior feedback appear with a separate Resubmit for review confirmation, and the review itself changes no status

#### Scenario: Owner sees pending resubmission
- **WHEN** the owner confirms resubmission and returns to My Profile
- **THEN** the latest submitted revision is read-only, its pending status is clear, and the prior decision remains distinguishable from the new review state


#### Scenario: Conditional gender details during review
- **WHEN** a reviewer requests gender details and the member selects Woman
- **THEN** The editor SHALL explain that only Self-described requires gender details. When feedback mentions gender details for a Man or Woman selection, the correction flow SHALL clarify applicability alongside the original feedback.
