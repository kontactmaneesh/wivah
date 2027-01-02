# Spec Delta

## ADDED Requirements

### Requirement: Notify interest participants
The system SHALL issue one private in-app notice per eligible event from activation onward. The receiving profile owner SHALL receive “Interest received” and the sending profile owner SHALL receive “Interest accepted”. The existing bell and inbox SHALL share counts, filters, history and read actions across review and interest notices.

#### Scenario: New request
- **WHEN** a send commits
- **THEN** the receiving owner sees one unread request on refresh and the sender receives no send confirmation notice

#### Scenario: Acceptance
- **WHEN** the recipient accepts a pending interest
- **THEN** the sender receives one acceptance and the recipient's earlier request retains its read state

#### Scenario: Other outcomes
- **WHEN** a send fails, a transition rolls back, a recipient declines or a sender withdraws
- **THEN** that action produces no new notice

### Requirement: Recover distinct interest events
Delivery failure SHALL preserve the committed action. Refresh SHALL recover eligible missing events across restarts without duplicating history or overwriting reads.

#### Scenario: Restart after missed delivery
- **WHEN** both deliveries fail, acceptance commits and concurrent refreshes follow a restart
- **THEN** each owner receives their respective event once with its original time and subsequent retries preserve read timestamps

#### Scenario: Withdraw and resend
- **WHEN** withdrawal precedes recovery of an undelivered request and a later permitted resend succeeds
- **THEN** recovery skips the withdrawn request and the new interest receives its own notice

### Requirement: Open a private interest safely
The system SHALL authorize the notice recipient and current participant role on every open. It SHALL exclude identities, photos, contact values, consent details and private profile facts from inbox content. Opening SHALL neither respond to an interest nor reveal contacts.

#### Scenario: Open an actionable event
- **WHEN** the recipient opens a pending request or the sender opens an acceptance
- **THEN** the corresponding Received or Sent tab focuses that exact entry and marks the notice read after successful display

#### Scenario: Already handled
- **WHEN** a member opens a received request already accepted
- **THEN** the entry shows its current accepted state without pending actions

#### Scenario: Withdrawn or unavailable
- **WHEN** an already delivered request is withdrawn, declined, deleted or loses visibility before display
- **THEN** generic history remains, opening offers a safe return to the inbox without private details, replacement selection or automatic read, and explicit marking remains available

#### Scenario: Foreign access
- **WHEN** a guest, admin-only account or another member attempts to inspect or mark the notice
- **THEN** access is denied without disclosing the notice or changing its read state
