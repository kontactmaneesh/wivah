# member-interests Specification

## Purpose

Let two eligible members record mutual interest and control pending requests while preserving each member’s visibility choices.

## Requirements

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

### Requirement: Eligible and unique requests
The API SHALL require authenticated active owners, distinct mutually visible approved profiles and rate-limited submission.

#### Scenario: Pilot sending limit
- **WHEN** a member has already sent three new interests in the preceding 24 hours
- **THEN** another send is refused with the time when sending becomes available, and the limit applies across devices

#### Scenario: Concurrent sends
- **WHEN** both members confirm simultaneously or repeat a send
- **THEN** exactly one pending request exists and the recipient sees Respond to interest on the sender’s profile

#### Scenario: Invalid request
- **WHEN** a guest, delegate, self-request, ineligible pair or throttled sender attempts submission
- **THEN** the service denies creation without revealing restricted profile data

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

### Requirement: Withdrawal cooling period
The server SHALL enforce a 72-hour wait from successful withdrawal for the withdrawing sender to initiate again toward the same recipient.

#### Scenario: Early retry across devices
- **WHEN** Arjun withdraws an interest to Priya and retries from another device before 72 hours elapse
- **THEN** the API refuses creation and returns the original deadline, which Sent and Priya’s profile display with local date, time and zone instead of a send action

#### Scenario: Exact expiry
- **WHEN** Arjun withdraws on 29 December at 4 PM IST and tries again on 1 January at 4 PM IST
- **THEN** he can send if all other checks pass

#### Scenario: Recipient initiates during the wait
- **WHEN** Priya sends Arjun a fresh eligible interest during his wait
- **THEN** Arjun can immediately accept or decline it and his wait does not affect sending to other eligible profiles
