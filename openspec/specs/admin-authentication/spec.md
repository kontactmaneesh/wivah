# admin-authentication Specification

## Purpose

Provide isolated, accountable administrator access to review local test profiles while preventing pilot credentials from authorizing production administration.

## Requirements

### Requirement: Local administrator is provisioned privately
The local pilot SHALL provision exactly one administrator through an owner-controlled local setup action. The development-only password SHALL be 5–128 characters. The owner may reset the password for the same active administrator using the same local setup action; the action SHALL refuse a second admin or converting an existing member. It SHALL store only an adaptive password hash, SHALL NOT expose admin signup, and SHALL NOT commit the password to source control.

#### Scenario: Owner provisions the administrator
- **WHEN** the owner enters a valid new admin password through the local setup action
- **THEN** one active admin account with an admin role and hashed password is available without printing or storing the plaintext password

#### Scenario: Owner resets the existing admin password
- **WHEN** the owner enters the same email as the existing active admin and a valid new password through the local setup action
- **THEN** the existing admin password hash is replaced without creating another admin

#### Scenario: Second or remote provisioning attempt
- **WHEN** a different admin already exists or the setup action runs outside local development
- **THEN** provisioning refuses to create another admin account or disclose credentials

### Requirement: Admin sign-in is isolated from member sign-in
The pilot SHALL provide a separate admin login with generic credential errors, server-side throttling, an opaque HttpOnly session, CSRF protection for writes, and server-side ADMIN authorization. A member session SHALL NOT authorize admin actions, and an admin credential SHALL NOT sign in through member login.

#### Scenario: Valid admin sign-in
- **WHEN** the provisioned active admin submits the correct password on the local admin login page
- **THEN** an admin-scoped session opens the review area

#### Scenario: Invalid login or member credential
- **WHEN** the password is wrong, the account is inactive, a member credential is used, or an attempt limit is reached
- **THEN** no admin session opens, with a generic failure and rate-limit feedback where applicable

#### Scenario: Unauthorized review request
- **WHEN** a guest, member, or expired admin session requests a review resource or decision
- **THEN** the server denies the request without exposing submitted profile details or changing a decision

#### Scenario: Admin signs out
- **WHEN** the administrator signs out
- **THEN** the admin session is revoked and protected pages require sign-in again

### Requirement: Password-only admin pilot is local only
The password-only admin pilot SHALL be unavailable in production and non-loopback environments. Production admin access SHALL require a separately approved MFA flow before review endpoints can be enabled there.

#### Scenario: Production or remote request
- **WHEN** an admin login, provisioning, or review request reaches a deployed or non-loopback environment
- **THEN** the pilot rejects it even if valid local credentials or session cookies are supplied
