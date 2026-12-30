## ADDED Requirements

### Requirement: Optional matching facts
The editor SHALL support optional religion, community, mother tongues, diet, smoking, alcohol, family type and family values through reviewed revisions. Sensitive sections SHALL default to private and require explicit owner opt-in for registered access. Public projections SHALL omit these fields.

#### Scenario: Owner edits sensitive facts
- **WHEN** an owner saves a new draft containing these facts
- **THEN** the published revision stays intact and the facts remain unavailable for matching until approved, published and visible to the evaluating member

## MODIFIED Requirements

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
