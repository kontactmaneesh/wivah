# Spec Delta

## MODIFIED Requirements

### Requirement: Recognizable profiles and informed sending
The service SHALL assign each profile a unique stable profile code and show it labeled “Wivaah ID” with chosen name, calculated age and permitted photo, city and profession in member discovery, details and interests.

#### Scenario: Private portrait
- **WHEN** Arjun selects Express interest on Priya’s full profile with his photo hidden from Priya
- **THEN** confirmation identifies Priya and previews Arjun with initials as Priya would see him, explains contact privacy and offers Send interest and Cancel

#### Scenario: Cancel or save privately
- **WHEN** a member cancels confirmation or shortlists a profile
- **THEN** no interest is created

#### Scenario: Existing member identification
- **WHEN** a member views the same profile in discovery, detail, interest confirmation and interests
- **THEN** each displayed profile identifier carries the label “Wivaah ID” and retains its original WV- code

#### Scenario: Sender and recipient in confirmation
- **WHEN** a member previews sending an interest
- **THEN** the sender and recipient each have their own unchanged code labeled “Wivaah ID”
- **AND** the preview preserves the existing photo and contact visibility rules
