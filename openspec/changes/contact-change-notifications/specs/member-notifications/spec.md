# Spec Delta

## Purpose

Notify Wivah members about relevant account and interest events while preserving the privacy boundaries of contact exchange.

## ADDED Requirements

### Requirement: Notify the other participant when shared contact details change
The system SHALL notify the other participant when a member changes an email address or mobile number that is covered by active bilateral consent for an accepted interest. Notification content SHALL NOT include the changed or previous contact values.

#### Scenario: Contact changes under active bilateral consent
- **WHEN** a participant changes an account contact while the interest is accepted and both participants have current-policy consent
- **THEN** the other participant receives a notice that the contact details changed
- **AND** the notice contains no email address, mobile number, or other actual contact value

#### Scenario: No active bilateral consent
- **WHEN** a contact changes while an interest is pending, declined, withdrawn, or accepted without current bilateral consent
- **THEN** no contact-change notification is sent for that interest

#### Scenario: Multiple eligible accepted interests
- **WHEN** a participant changes a contact covered by active bilateral consent in more than one accepted interest
- **THEN** each eligible counterpart receives a privacy-safe notice, and no other member is notified

#### Scenario: Notification links back to the accepted interest
- **WHEN** a participant opens a contact-change notification
- **THEN** Wivah opens the corresponding accepted interest and applies the existing participant and consent authorization checks before showing current contact details
