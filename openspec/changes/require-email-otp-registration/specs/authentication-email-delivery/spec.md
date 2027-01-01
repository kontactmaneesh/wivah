# Authentication email delivery

## Purpose

Wivaah delivers time-sensitive member verification and recovery messages reliably while keeping credentials private and distinguishing receipt from proof of ownership.

## ADDED Requirements

### Requirement: Authentication email is queued durably
The system SHALL persist the challenge and encrypted message together before dispatch through Resend from Wivaah <verify@auth.wivaah.com>. It SHALL suppress obsolete messages and keep codes, proofs, cookies, plaintext payloads and recipient details out of operational logs and public responses.

#### Scenario: Database write fails
- **WHEN** the challenge or outbox transaction fails
- **THEN** no partial message or usable challenge survives and no email is sent

#### Scenario: New challenge is committed
- **WHEN** a hosted request queues an eligible message after an idle period
- **THEN** the API initiates dispatch after commit without waiting for another visitor or the next scheduled sweep

### Requirement: Dispatch recovers interrupted sends
The system SHALL recover due and abandoned sends independently of member traffic, bound retries to five total attempts per message and its validity window, and use the same provider idempotency key and content for every retry of one delivery.

#### Scenario: Two workers claim the same message
- **WHEN** an immediate attempt and a scheduled sweep race
- **THEN** only one claim succeeds and retries of the same message retain the same send identity

#### Scenario: Provider response is lost
- **WHEN** a worker stops after provider acceptance but before recording the result
- **THEN** a later sweep recovers the stale claim and safely reconciles or retries it
- **AND** exhausted uncertain outcomes remain distinguishable from confirmed failure

#### Scenario: Retry would send an obsolete code
- **WHEN** a code expires, is revoked, locked or consumed before the next attempt
- **THEN** the worker skips that send even if a retry was previously scheduled

#### Scenario: Provider rejects a message permanently
- **WHEN** a permanent failure occurs
- **THEN** the system stops retrying and records a sanitized reason without activating the account

### Requirement: Signed events establish delivery evidence
The API SHALL verify the original webhook body and signature metadata with the environment-specific signing secret, deduplicate events and correlate them to provider messages. Provider acceptance, delivery and subsequent adverse events SHALL be distinguishable. No event SHALL grant access.

#### Scenario: Real staging delivery
- **WHEN** Resend accepts a controlled message and its valid signed delivery event arrives
- **THEN** acceptance and delivery are traceable separately and email ownership remains unverified until code verification

#### Scenario: Forged or stale event
- **WHEN** a signature is missing, altered or outside the allowed timestamp tolerance
- **THEN** the endpoint rejects the request without changing delivery or account state

#### Scenario: Duplicate or reordered events
- **WHEN** delivery arrives before the send result, is replayed, or is followed by a late sent event and a complaint
- **THEN** the delivery links once, the late sent event cannot downgrade delivery, and the complaint remains actionable

### Requirement: Hosted operation isolates environments
The system SHALL keep credentials server-side, reject local bypass flags in hosted environments, isolate preview data and recipients, authenticate retry invocations and expose aggregate failure and backlog signals.

#### Scenario: Unsafe configuration
- **WHEN** a hosted build enables fixed codes, pilot access or mock members, or lacks a required secret
- **THEN** readiness fails closed before serving member authentication

#### Scenario: Unauthorized sweep or preview
- **WHEN** a caller lacks valid scheduler credentials or a preview requests mail to an unapproved recipient
- **THEN** no queued mail is dispatched by that operation and no production data is exposed

#### Scenario: Scheduler interruption
- **WHEN** scheduled sweeps stop while outstanding work ages
- **THEN** operators can detect the missed runs and overdue queue without inspecting email content
