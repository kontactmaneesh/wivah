## MODIFIED Requirements

### Requirement: Participant actions and history
Members SHALL see their own Received and Sent lists with dates, profile links, status and a navigation count of pending received interests.

#### Scenario: Acceptance
- **WHEN** the recipient accepts a pending request
- **THEN** both lists show Interest accepted, the pending count decreases and neither party can send another active request
- **AND** both participants can view the other's available contacts once both agree to sharing

#### Scenario: Decline
- **WHEN** the recipient declines
- **THEN** only that recipient may initiate a fresh request for this pair

#### Scenario: Withdrawal
- **WHEN** the sender withdraws a pending request
- **THEN** the recipient can no longer respond and the request is marked Withdrawn

#### Scenario: Conflicting actions
- **WHEN** acceptance and withdrawal race
- **THEN** only one transition succeeds and both views reflect the stored outcome

#### Scenario: Unauthorized access
- **WHEN** another account attempts to read or act on an interest or the sender tries to accept
- **THEN** access is denied and the record stays unchanged

#### Scenario: Visibility revoked
- **WHEN** a counterpart becomes inaccessible after sending
- **THEN** lists show Profile unavailable without identifying details or photo links, acceptance is disabled and the sender can still withdraw a pending request
## ADDED Requirements

### Requirement: Informed mutual contact exchange
The system SHALL preview the acting member's own saved email and mobile where present before sending or accepting. One field SHALL suffice regardless of login method or verification, with no verification labels. Sharing SHALL require an accepted interest and both participants' consent for that interest.

#### Scenario: Send and accept
- **WHEN** the sender confirms sharing upon acceptance and the recipient chooses Accept & share contact details
- **THEN** both immediately have View contact details in their respective Sent and Received entries without a second request

#### Scenario: Available channels
- **WHEN** either participant views an eligible connection with email only, mobile only or both
- **THEN** they see exactly the other member's populated fields, including both when either was used to sign in

#### Scenario: Contact details change after consent
- **WHEN** a participant changes their saved email or mobile after consenting to an accepted interest
- **THEN** the other participant sees the current saved contact values without another consent prompt

#### Scenario: Earlier privacy promise
- **WHEN** an earlier pending interest is accepted or an earlier accepted interest is opened
- **THEN** each participant can confirm their own sharing after preview and both contacts stay private until both agree and the interest is accepted

#### Scenario: Restricted access
- **WHEN** a guest, delegate or unrelated member requests contacts, either profile becomes unavailable, or the interest is pending, declined or withdrawn
- **THEN** the service withholds all contact values and the interface hides the reveal action

#### Scenario: Browsing
- **WHEN** members browse searches, summaries or interest lists after acceptance
- **THEN** these responses omit contact values and only the dedicated authorized view displays them
