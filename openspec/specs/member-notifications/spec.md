# Member Notifications Specification

## Purpose

Give members a private, persistent in-app record of profile review activity and a safe route to the current status and feedback.

## Requirements

### Requirement: Record owner review events
The system SHALL deliver one in-app notice to the profile owner per successful review decision or confirmed correction resubmission from activation onward. Each notice SHALL identify the event and its time. Delivery problems SHALL leave successful business actions intact and allow recovery without duplicates.

#### Scenario: Admin approves
- **WHEN** approval commits
- **THEN** the owner receives “Profile approved” with View profile leading to the member visibility explanation

#### Scenario: Admin asks for corrections
- **WHEN** a change request commits
- **THEN** the owner receives “Changes requested” with View feedback leading to the reason and Make corrections for the eligible revision

#### Scenario: Admin rejects
- **WHEN** rejection commits
- **THEN** the owner receives “Profile rejected” with View decision leading to the read-only rejection and reason without a retry action

#### Scenario: Owner resubmits
- **WHEN** a saved correction successfully returns to pending review
- **THEN** the owner receives “Profile resubmitted” with View status leading to the private pending section

#### Scenario: No qualifying transition
- **WHEN** a member first submits, saves or previews a correction, or a transition fails or rolls back
- **THEN** that operation creates no notice

#### Scenario: Recovery and repeat decisions
- **WHEN** delivery fails after commit and processing retries twice before a later decision on another revision
- **THEN** the original transition remains committed and each distinct event appears once, even for repeated changes requested

### Requirement: Member bell and inbox
The signed-in member shell SHALL offer a bell with the recipient's total unread count, a recent dropdown and a full Notifications page with All and Unread filters. Listing SHALL preserve read state.

#### Scenario: Inspect recent items
- **WHEN** a member opens the desktop bell with six unread items
- **THEN** the badge shows six, the dropdown presents the newest five with time, unread indicators and actions, and View all notifications opens All

#### Scenario: Filter history
- **WHEN** a member switches to Unread and loads more results
- **THEN** only unread items appear newest first without repeats across pages and All restores access to read history

#### Scenario: Empty and unavailable
- **WHEN** the member has no notices or no unread items
- **THEN** the relevant empty state appears and zero unread hides the badge
- **WHEN** loading fails
- **THEN** an accessible retry is available and the failure is distinguishable from an empty result

### Requirement: Retained and consistent read state
The system SHALL persist individual and bulk read state for the recipient, keep history across sessions and revisions, and make repeated read requests idempotent. Reading SHALL NOT change the profile.

#### Scenario: Read one
- **WHEN** the owner opens a notice successfully or selects Mark as read
- **THEN** the count decreases once, the item leaves Unread and remains in All after sign-in, and explicit marking keeps the current page open

#### Scenario: Read all across pages
- **WHEN** the member chooses Mark all as read
- **THEN** every existing unread item for that member across pages becomes read and a notice delivered after the operation's snapshot stays unread

#### Scenario: Failed write
- **WHEN** marking fails
- **THEN** the UI reports the failure, refreshes authoritative state and offers retry without losing history

### Requirement: Private inbox and authorized destinations
The system SHALL limit list, count, read and navigation to the authenticated recipient. It SHALL keep reviewer reasons, contact values, reviewer identities and private profile facts out of notifications. Opening a notice SHALL recheck access and focus the relevant current section of the intended profile.

#### Scenario: Non-primary profile
- **WHEN** the owner follows View feedback for another owned profile
- **THEN** My Profile selects the referenced profile and focuses the current feedback without creating a draft

#### Scenario: Superseded decision
- **WHEN** a prior request is opened after resubmission or a newer decision
- **THEN** history identifies the earlier event and the destination shows current status with only currently permitted actions

#### Scenario: Unauthorized or missing target
- **WHEN** a guest, admin-only session or different member attempts access, or the destination becomes unavailable
- **THEN** the system withholds unauthorized data and actions, prevents foreign read mutations and offers a safe sign-in or unavailable state without falling back to another profile

### Requirement: Responsive member experience
The interface SHALL use the existing member design system and accessible controls across desktop and mobile.

#### Scenario: Narrow screen or enlarged text
- **WHEN** the member uses a 320 CSS pixel viewport or 200% text
- **THEN** the bell opens the full inbox on narrow screens and filters, timestamps, read controls and feedback actions remain reachable without horizontal page scrolling

#### Scenario: Keyboard and assistive technology
- **WHEN** a keyboard user opens and dismisses the dropdown with Escape or changes read state
- **THEN** dismissal restores focus to the bell, focus remains visible, and unread state and count changes are announced without relying on color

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
