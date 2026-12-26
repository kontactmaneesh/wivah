# admin-profile-review Specification

## Purpose

Let a local administrator decide submitted member profile revisions, retain accountable decision history, and control when a reviewed revision becomes visible to other signed-in test members.

## Requirements

### Requirement: Admin can inspect the review queue
The pilot SHALL show submitted profiles in a pending queue and profile statuses in an all-profiles view. Review detail SHALL use the immutable submitted revision and limit access to information needed for the decision.

#### Scenario: Pending profile appears
- **WHEN** a member submits an eligible draft
- **THEN** the administrator can find its pending revision and submission time in the review queue

#### Scenario: Draft appears in all-profiles status
- **WHEN** the administrator opens all-profiles view
- **THEN** a draft can appear with its status but its private draft contents cannot be decided or exposed through the review detail

### Requirement: Admin can decide a pending revision
An authorized administrator SHALL approve, request changes, or reject a pending revision. Request changes and rejection SHALL require a written reason. The server SHALL reject stale, duplicate, unauthorized, or self-review decisions without changing the profile.

#### Scenario: Approval
- **WHEN** the administrator approves the current pending revision
- **THEN** that exact revision and its profile become approved, the revision becomes the published revision, and member-only visibility is assigned atomically

#### Scenario: Request changes or rejection
- **WHEN** the administrator requests changes or rejects with a written reason
- **THEN** the profile leaves pending review, remains undiscoverable, and the owner can see the decision and reason

#### Scenario: Missing reason or stale decision
- **WHEN** a reason is absent for a negative decision, the revision changed, or the profile is no longer pending
- **THEN** the decision is rejected with actionable feedback and no publication occurs

#### Scenario: Self-review attempt
- **WHEN** an administrator attempts to decide their own profile
- **THEN** the decision is denied and the profile remains unchanged

### Requirement: Decisions have a durable audit trail
The pilot SHALL record each successful decision with actor, target profile, target revision, decision, timestamp, and reason when required. It SHALL expose decision history only to authorized administrators and the owner for their own result.

#### Scenario: Administrator revisits a decision
- **WHEN** the administrator opens decision history after a completed decision
- **THEN** the recorded actor, profile, revision, decision, time, and applicable reason are available

#### Scenario: Decision transaction fails
- **WHEN** a decision cannot be committed completely
- **THEN** neither the status/publication change nor a success audit record is committed
