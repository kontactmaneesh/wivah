# member-profile-editing Specification

## Purpose

Help signed-in members complete a private profile in small, understandable sections and inspect the saved member-visible result before requesting human review.

## Requirements

### Requirement: Optional matching facts
The editor SHALL support optional religion, community, mother tongues, diet, smoking, alcohol, family type and family values through reviewed revisions. Sensitive sections SHALL default to private and require explicit owner opt-in for registered access. Public projections SHALL omit these fields.

#### Scenario: Owner edits sensitive facts
- **WHEN** an owner saves a new draft containing these facts
- **THEN** the published revision stays intact and the facts remain unavailable for matching until approved, published and visible to the evaluating member

### Requirement: My Profile has contextual section navigation
The member's My Profile page SHALL group editable facts under Basic information, Physical details, Location, Education & career, About me, and Partner preferences. Section navigation SHALL appear only in My Profile, identify the selected section, and preserve the member's in-progress entries while switching sections. The top-level member navigation SHALL remain available.

#### Scenario: Move between profile sections
- **WHEN** an authenticated owner opens My Profile and selects another section
- **THEN** that section is shown with an identifiable selected state and the owner's unsaved entries remain in the editor

#### Scenario: Leave My Profile
- **WHEN** the member opens Dashboard, Discover Matches, or Shortlisted
- **THEN** the profile section navigation is absent and only the selected top-level destination is shown

#### Scenario: Narrow or keyboard navigation
- **WHEN** the owner uses a narrow viewport, enlarged text, or a keyboard to change sections
- **THEN** every section and field remains reachable without horizontal page scrolling or lost focus indication

#### Scenario: Open preferences from About me
- **WHEN** the owner selects Partner preferences after About me
- **THEN** the same editor as the sidebar opens with a return path that preserves unsaved profile fields and keeps the public draft independent

### Requirement: Required progress is distinct from optional detail
The profile editor SHALL show completion of the six existing required facts and identify missing or invalid required information. Conditional gender and marital-status explanations SHALL retain their current validation. Optional physical, education, career, about-me, and partner-preference fields SHALL not reduce required-field progress or prevent submission when omitted.

#### Scenario: New account opens My Profile
- **WHEN** an owner has only display name, gender, and date of birth saved
- **THEN** the editor shows 3 of 6 required details completed and identifies the remaining required facts without treating optional sections as incomplete blockers

#### Scenario: Complete required details with empty optional sections
- **WHEN** the owner saves all six required facts and leaves every optional section blank
- **THEN** the editor shows 6 of 6 required details completed and offers the existing Review & submit action after the save

#### Scenario: Conditional explanation is missing
- **WHEN** a chosen gender or marital status requires an explanation that is blank
- **THEN** the editor identifies that missing explanation and does not indicate submission readiness

### Requirement: Owner can save optional physical and partner-height details
The owner SHALL be able to save optional height in Physical details and optional preferred height bounds in Partner Preferences. Values SHALL be positive whole centimetres without a product-specific upper limit. Maximum SHALL be at least minimum when both are set. Partner preferences SHALL save independently of profile review, remain owner-only, and affect recommendations only after the owner selects Required or Preferred. Manual search ordering SHALL remain unchanged.

#### Scenario: Save and return
- **WHEN** an owner saves valid optional height details and returns after refresh or sign-in
- **THEN** the same values appear in the respective owner controls without changing its private status or required completion count

#### Scenario: Skip optional height details
- **WHEN** an owner leaves height and both preferred-height bounds blank
- **THEN** draft saving and eligible submission remain available

#### Scenario: Invalid preference values
- **WHEN** a provided height is not a positive whole-centimetre integer, or the preferred maximum is less than the preferred minimum
- **THEN** the save is rejected with field-associated feedback and the prior saved values remain unchanged

#### Scenario: No product-specific height range is assumed
- **WHEN** an owner supplies whole-centimetre height values and the preferred bounds are correctly ordered
- **THEN** the values are not rejected because they fall outside the unapproved proposed 120–230 cm range

#### Scenario: Another viewer requests private preferences
- **WHEN** a guest or another member requests a profile summary or candidate detail
- **THEN** the owner's preferred-height values are absent from that response

#### Scenario: Existing saved preference
- **WHEN** an owner opens the editor with previously saved private height bounds
- **THEN** the editor restores both bounds without choosing Required for them and asks them to confirm a mode before using those values for ranking

### Requirement: Owner can preview the saved member-visible profile
My Profile SHALL provide a separate preview of the latest saved revision using only fields permitted for a signed-in member view. The preview SHALL identify that a private draft is not yet discoverable, and it SHALL hide contact details, exact birth date, and partner preferences. It SHALL not submit or publish the profile.

#### Scenario: Preview saved draft
- **WHEN** an owner opens Preview as a member after saving a draft
- **THEN** the preview shows the saved, allowed profile facts and a private-draft notice without changing profile status

#### Scenario: Unsaved edits exist
- **WHEN** the editor has unsaved changes and the owner requests a saved-state preview
- **THEN** the interface asks the owner to save or discard those changes before showing the saved preview, without silently including unsaved values

#### Scenario: Preview and submission review are distinct
- **WHEN** the owner leaves Preview as a member and opens Review & submit
- **THEN** the latter shows the saved owner review with the existing confirmation and privacy notice; the preview itself has not requested admin review

#### Scenario: Preview unavailable
- **WHEN** saved profile data or its permitted projection cannot be loaded
- **THEN** the owner sees a retryable error rather than guessed values or private fields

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
