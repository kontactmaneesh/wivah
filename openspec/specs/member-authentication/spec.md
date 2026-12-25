# member-authentication Specification

## Purpose

Members can register and sign in with an email address or mobile number and a password. Account access and contact ownership are tracked separately.

## Requirements

### Requirement: Signup uses one identifier

The system SHALL accept exactly one email address or mobile number for signup, normalize it before checking uniqueness, and complete signup with a password without sending or requesting an OTP.

#### Scenario: Signup with email
- **WHEN** a new member supplies a valid email, an acceptable password, and valid profile basics
- **THEN** the system creates one account with an unverified email and starts a signed-in session

#### Scenario: Signup with mobile
- **WHEN** a new member supplies a valid India mobile number, an acceptable password, and valid profile basics
- **THEN** the system stores the mobile number in E.164 form, marks it unverified, and starts a signed-in session

#### Scenario: Invalid identifier selection
- **WHEN** a signup submission has neither identifier, both identifiers, or an invalid identifier
- **THEN** the system rejects the request without creating an account, draft, or session

### Requirement: Registration protects existing identifiers

The system SHALL offer a neutral login prompt throughout signup and enforce uniqueness of each supplied normalized contact. It SHALL use a generic duplicate response and provide no public contact-existence lookup.

#### Scenario: An equivalent identifier is already registered
- **WHEN** someone attempts to sign up with an email or mobile that matches an existing normalized identifier
- **THEN** signup returns a generic response and leaves the original credentials, contact ownership state, and profile data intact

#### Scenario: Concurrent signup with the same identifier
- **WHEN** two valid signup requests for the same normalized identifier arrive concurrently
- **THEN** at most one account and its initial draft are created, and the other request receives the generic failure response

### Requirement: Signup creates a private profile draft

The system SHALL validate the required profile basics on the server and save an initial private draft with the new account. The member dashboard SHALL use the saved profile display name.

#### Scenario: Saved profile is visible to its member
- **WHEN** a new member completes signup with a valid display name, gender, date of birth, and the gender description when required
- **THEN** `/dashboard` shows the saved display name after load and refresh, and **My Profile** shows the saved basics
- **AND** the draft and birth date are unavailable through guest search and public summaries

#### Scenario: Profile subject is under 18 or the date is invalid
- **WHEN** a signup submission supplies an underage or invalid birth date
- **THEN** the system rejects signup without saving a partial account or draft

### Requirement: Login verifies credentials and account status

The system SHALL verify the password for the supplied normalized identifier on the server. It SHALL store passwords using an adaptive hash, enforce account status, throttle signup and login, and report credential failures generically.

#### Scenario: Returning member signs in
- **WHEN** an eligible member enters their registered email or mobile and correct password
- **THEN** the system starts a signed-in session for the existing account without requesting an OTP or changing the contact verification state

#### Scenario: Credential failure or ineligible account
- **WHEN** the identifier is unknown, the password is incorrect, or the account cannot sign in
- **THEN** the system returns a generic authentication failure without creating a session or confirming contact registration

#### Scenario: Attempt limit is reached
- **WHEN** signup or login exceeds its approved server-side attempt limit
- **THEN** the system returns a generic `429` and `Retry-After` when either the identifier or IP window is full

#### Scenario: Attempt window clears
- **WHEN** sufficient attempts expire from the rolling window
- **THEN** an eligible request can proceed again

### Requirement: Signup checks password strength

The local pilot SHALL accept passwords of 5–128 Unicode code points after NFC normalization. It SHALL allow spaces and password manager paste, reject common or compromised passwords using a local blocklist, and store a salted Argon2id hash.

#### Scenario: Valid passphrase
- **WHEN** the member supplies an acceptable passphrase including spaces
- **THEN** registration accepts it and sign-in verifies the full password

#### Scenario: Invalid or blocked password
- **WHEN** the chosen password is outside the allowed length or matches the blocklist
- **THEN** signup asks for a different password without creating an account

#### Scenario: Password at the local minimum
- **WHEN** a pilot member registers with an acceptable five-character password
- **THEN** signup succeeds and the same password works for later sign-in

### Requirement: Sessions protect member access

The system SHALL issue opaque server-side sessions through HttpOnly cookies, use Secure cookies in production, and keep session secrets out of response bodies and browser storage. It SHALL enforce the approved CSRF, idle and absolute expiry, and session revocation rules.

#### Scenario: Session expires or is revoked
- **WHEN** a session is revoked, idle for 30 minutes, or reaches its seven-day absolute lifetime
- **THEN** the session no longer authorizes access to private member data

#### Scenario: A cookie-authenticated write lacks CSRF proof
- **WHEN** a member request to change private data has a missing or invalid CSRF token or unapproved origin
- **THEN** the system rejects the change

#### Scenario: Member signs out
- **WHEN** a member chooses current-device or all-device logout
- **THEN** the corresponding session or sessions are revoked according to the selected action

### Requirement: Unverified contacts do not establish ownership

The system SHALL track contact verification independently from account access. It SHALL restrict use of unverified contacts for ownership claims, sensitive communications, and recovery according to the approved authentication policy.

#### Scenario: An unverified contact is supplied for recovery
- **WHEN** a recovery attempt relies on an unverified email or mobile number
- **THEN** the system does not send a recovery link or verification code to that contact or grant account access through it

### Requirement: Pilot access is limited to member home, public discovery and own private draft

The local pilot SHALL give a signed-in test member access to the dashboard, read-only profile discovery, their own private draft, and submission of that draft for review. The owner SHALL be able to view their own pending submission and decision feedback. The pilot SHALL exclude member interactions and password recovery.

#### Scenario: Pilot navigation offers only implemented destinations
- **WHEN** a signed-in pilot member opens the member area
- **THEN** Dashboard, Discover Matches, and My Profile are working destinations, and deferred destinations are omitted

#### Scenario: Pilot member browses public summaries
- **WHEN** a signed-in pilot member opens Discover Matches or a public summary
- **THEN** only approved, published data permitted by the signed-in member projection is shown and the flow remains read-only

#### Scenario: An unverified pilot member edits their own draft
- **WHEN** a pilot member with an unverified contact signs in and saves changes to their private draft
- **THEN** the system saves the changes and loads the member's saved display name on the dashboard

#### Scenario: A pilot member submits their own eligible draft
- **WHEN** an eligible signed-in pilot member reviews and confirms their own saved draft
- **THEN** the profile enters pending review and remains private, and its owner can view the submitted content after signing in again

#### Scenario: Admin approves another member's submission
- **WHEN** an administrator approves a different member's submitted revision
- **THEN** another signed-in local member can discover its permitted summary, while guest discovery remains limited to public profiles

#### Scenario: A pilot member attempts an action outside the allowed scope
- **WHEN** a pilot member tries to access another member's private profile, publish their profile, use member interactions, or recover their password
- **THEN** the system does not grant access, change public or interaction state, or start recovery

### Requirement: Existing OTP test accounts remain intact

The local pilot SHALL preserve existing OTP test account IDs, roles, status, profile ownership, and recorded verification. Password signup in the pilot SHALL use fresh identifiers and create separate local test accounts.

#### Scenario: Someone tries to re-register an existing OTP account
- **WHEN** a caller submits an existing OTP test account's identifier through password signup
- **THEN** the system does not set a password, create another account for that identifier, or grant access to that member's session or profile

#### Scenario: Local migration preserves test records
- **WHEN** the pilot schema is applied to a local database that already has OTP test accounts and drafts
- **THEN** the accounts and their drafts retain the same owners, IDs, and verification state
