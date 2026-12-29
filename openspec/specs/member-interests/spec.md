# member-interests Specification

## Purpose

Let two eligible members record mutual interest and control pending requests while preserving each member’s visibility choices.

## Requirements

### Requirement: Recognizable profiles and informed sending
The service SHALL assign each profile a unique stable Wivah ID and show it with chosen name, calculated age and permitted photo, city and profession in member discovery, details and interests.

#### Scenario: Private portrait
- **WHEN** Arjun selects Express interest on Priya’s full profile with his photo hidden from Priya
- **THEN** confirmation identifies Priya and previews Arjun with initials as Priya would see him, explains contact privacy and offers Send interest and Cancel

#### Scenario: Cancel or save privately
- **WHEN** a member cancels confirmation or shortlists a profile
- **THEN** no interest is created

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
- **THEN** both lists show Interest accepted, the pending count decreases and neither party can send another active request or access contact details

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
