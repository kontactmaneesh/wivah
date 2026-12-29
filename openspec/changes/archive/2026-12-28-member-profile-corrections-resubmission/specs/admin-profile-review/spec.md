# Spec Delta

## ADDED Requirements

### Requirement: Admin can review a corrected submission in context
The authorized administrator SHALL see a corrected submission in the existing pending queue with a resubmission indicator. Its review detail SHALL show the latest immutable submitted revision, the prior change-request reason, and a clear comparison with the previously reviewed revision. Decisions SHALL target only the current pending revision.

#### Scenario: Corrected submission enters queue
- **WHEN** a member resubmits an eligible correction
- **THEN** the existing pending queue identifies it as a resubmission and shows its new submission time

#### Scenario: Admin compares revision and feedback
- **WHEN** an authorized administrator opens the corrected submission
- **THEN** the latest submitted facts, prior change-request reason, and changed versus unchanged reviewable fields are distinguishable

#### Scenario: Admin decides current revision
- **WHEN** an authorized administrator approves, requests changes, or rejects the current pending correction
- **THEN** the existing decision rules apply to that exact revision and the decision is recorded without changing earlier submitted revisions or decisions

#### Scenario: Stale or unauthorized review
- **WHEN** an administrator acts on an earlier revision, a profile that is no longer pending, or a profile they may not review
- **THEN** the action is denied without a new decision or publication


#### Scenario: Conditional gender details during review
- **WHEN** a reviewer requests gender details and the member selects Woman
- **THEN** Review facts and comparisons SHALL show Gender details as Not applicable for Man or Woman independently for each revision. For Self-described they SHALL show the description or Not provided if missing.
