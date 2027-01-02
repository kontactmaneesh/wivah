# Member authentication

## REMOVED Requirements

### Requirement: Signup uses one identifier
**Reason**: Mandatory email ownership and optional mobile supersede either-identifier signup.
**Migration**: Move new members to verified signup, retain existing account IDs and provide legacy access as specified below.

## MODIFIED Requirements

### Requirement: Login verifies credentials and account status

The system SHALL verify the password for the supplied normalized identifier on the server. It SHALL store passwords using an adaptive hash, enforce account status, throttle signup and login, and report credential failures generically.

#### Scenario: Returning member signs in
- **WHEN** an eligible member enters their registered email (or an eligible legacy mobile identifier) and correct password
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
The system SHALL enforce 10–128 Unicode code points after NFC normalization for password creation, enrollment, change and reset, without mandatory uppercase, digit or symbol rules. It SHALL allow spaces, paste and autofill, reject common or compromised choices via a local blocklist and store salted Argon2id hashes. Sign-in SHALL verify existing valid hashes under their original length rules.

#### Scenario: Valid passphrase
- **WHEN** a member chooses an acceptable passphrase with spaces
- **THEN** the system accepts and verifies the full passphrase

#### Scenario: Inclusive limits and no composition rules
- **WHEN** members choose unblocked lowercase-only passwords containing exactly 10 or 128 code points after normalization
- **THEN** each is accepted and verified in full at login

#### Scenario: Valid passphrase
- **WHEN** the member supplies an acceptable passphrase including spaces
- **THEN** registration accepts it and sign-in verifies the full passphrase

#### Scenario: Invalid or blocked password
- **WHEN** the chosen password is outside the allowed length or matches the blocklist
- **THEN** signup asks for a different password without creating an account

#### Scenario: Password at the former pilot minimum
- **WHEN** a member proposes an acceptable five-character password for a new account
- **THEN** the production signup rejects it without creating an account

#### Scenario: Invalid or blocked password
- **WHEN** a new password contains 9 or 129 code points or matches the blocklist
- **THEN** the API rejects it without changing credentials or creating an account or session

#### Scenario: Password at the local minimum
- **WHEN** a member proposes a five-character password for a new registration
- **THEN** the production API rejects the historical pilot minimum

#### Scenario: Current member has a shorter password
- **WHEN** an eligible existing member signs in with a valid legacy password below ten characters
- **THEN** access continues and any replacement password must meet the new policy

## ADDED Requirements

### Requirement: Verified email gates registration
The system SHALL require a valid normalized email for all new members. It SHALL show password creation only after successful email OTP verification. An optional valid India mobile number SHALL be stored in E.164 format as unverified. No SMS SHALL be sent.

#### Scenario: Email only or email with mobile
- **WHEN** a new member proves email ownership, chooses a permitted password and completes valid profile basics with or without mobile
- **THEN** completion atomically consumes the signup proof, creates a single active email-verified member, private draft and fresh session
- **AND** refreshing the dashboard shows the saved member while guest views omit private basics and contacts

#### Scenario: Bypass or abandonment
- **WHEN** the caller submits mobile alone, posts credentials directly, omits mandatory basics, abandons verification or supplies an invalid optional number
- **THEN** no active member, draft or session results and the optional number cannot substitute for verified email

#### Scenario: Existing or concurrent claim
- **WHEN** an existing normalized contact is supplied or two completions race for a unique contact
- **THEN** at most one registration succeeds, losers receive a generic failure and existing ownership, credentials and profiles remain intact

### Requirement: Verification authority is narrow and single use
The server SHALL issue six-digit email codes valid for five minutes from issuance. A valid registration code SHALL be exchanged only for a single-use signup proof valid for ten minutes from verification. The server SHALL bind each proof to the normalized email, purpose and relevant member or signup context. Verification alone SHALL grant no session or private member access.

#### Scenario: Proof boundaries
- **WHEN** callers substitute another address, purpose or member, reuse a consumed proof or present one at or after ten minutes
- **THEN** the server rejects completion without creating a session or changing the account

#### Scenario: Old endpoint or unsupported purpose
- **WHEN** a client invokes a retired OTP login, pilot shortcut, forged purpose or registration endpoint without verification
- **THEN** the hosted server refuses access even if the client bypasses the UI

#### Scenario: Challenge expires or is replaced
- **WHEN** a code is five minutes old, used, locked or superseded by an authorized resend
- **THEN** it cannot generate a proof and a new request cannot revive it

### Requirement: Verified email password recovery
The system SHALL send recovery OTPs only for eligible active members with verified email, provide a neutral request response, and authorize only a single password replacement after successful recovery verification.

#### Scenario: Successful reset
- **WHEN** the owner verifies the recovery OTP and completes a valid password reset
- **THEN** the old password, pending recovery proofs and previous sessions stop working
- **AND** the member receives a security notice and must sign in again using the new password

#### Scenario: Ineligible or unknown identifier
- **WHEN** an unknown, disabled, admin-only, mobile-only or unverified account requests recovery
- **THEN** the public response matches an eligible request and no usable recovery email or session is issued

#### Scenario: Proof replay or ownership change
- **WHEN** a reset proof is expired, already used, bound to a stale address or presented for signup or login
- **THEN** it cannot change credentials or create a session

### Requirement: Existing members retain account continuity
The system SHALL preserve IDs, hashes, eligible sessions, verification evidence, roles, profile ownership, privacy and consents. It SHALL support existing email/password accounts, legacy mobile/password access and purpose-limited password enrollment for verified OTP-only members. It SHALL keep administrator and pilot permissions separate.

#### Scenario: Member enrolls a password
- **WHEN** an eligible verified OTP-only member proves ownership for enrollment and chooses a password
- **THEN** email and password work for the original account and no duplicate draft or role is created

#### Scenario: Legacy contact verification
- **WHEN** an existing member authenticates with a valid legacy password and verifies their own unverified email or attaches a unique email to a mobile-only account
- **THEN** the original account gains verified email access without automatically publishing the contact, marking mobile verified or expanding consent

#### Scenario: Contact conflict or missing ownership
- **WHEN** an address belongs to another member or the requester lacks both existing access and verified recovery email
- **THEN** the system preserves the accounts separately and refuses automatic reassignment or reset

#### Scenario: Ineligible privileges
- **WHEN** a suspended user, administrator or local pilot attempts to use a production member flow to gain unauthorized access
- **THEN** member safeguards deny the action and existing role and status restrictions remain effective

### Requirement: Server-side challenge abuse limits
The system SHALL apply a 60-second resend cooldown, five sends per normalized address per hour, twenty per client IP per hour and five incorrect guesses per challenge. It SHALL limit failed verifications across challenges by address and IP, including concurrent requests across instances.

#### Scenario: Cooldown and hourly windows
- **WHEN** a request is inside cooldown or exceeds an email or IP budget
- **THEN** it returns a neutral response without another send or premature invalidation of a usable challenge

#### Scenario: Lockout and rolling limits
- **WHEN** five wrong guesses occur or the cross-challenge verification budget is exhausted
- **THEN** the locked code fails even if correct and resending cannot clear the wider throttle
- **AND** after the window clears a fresh eligible challenge can succeed

#### Scenario: Parallel verification
- **WHEN** two callers verify the same valid code simultaneously
- **THEN** at most one obtains a proof and logs and browser responses expose no OTP or account-existence signal
