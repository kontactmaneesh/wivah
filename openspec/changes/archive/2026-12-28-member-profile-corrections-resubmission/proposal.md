## Why

An administrator can request changes to a submitted profile, but the member can only read the feedback. The profile stays unavailable to other members and there is no path to correct and resubmit it. This blocks the intended review journey for otherwise eligible members. The product owner selected member corrections and resubmission as the next MVP feature in [the implementation sequence](../../../docs/IMPLEMENTATION_STATUS.md) and previously recorded the intended revision-based flow in [the decision log](../../../docs/DECISION_LOG.md).

## What Changes

- Show the administrator's change request and decision date on the member's My Profile page, with a clear **Make corrections** action.
- Let the owner create a new private draft revision from a `CHANGES_REQUESTED` profile, edit it in the existing sectioned profile editor, and preview the saved member-visible summary.
- Show a saved-revision **Review corrections** step with the prior feedback and a separate **Resubmit for review** confirmation.
- On resubmission, return the new revision to `PENDING_APPROVAL`. Keep it private and read-only while pending.
- Show the resubmitted revision in the existing admin review queue and detail view. Include the prior change request and a clear comparison of the submitted facts so the administrator can decide the new revision.
- Preserve the earlier submitted revision, written decision, and audit trail. Apply the existing approval, request-changes, and rejection rules to the new submission.

This change does not enable editing or withdrawing a pending submission. It does not enable resubmission after `REJECTED`, editing an approved profile, photos, or production administrator authentication. Those decisions remain separate.

## Capabilities

### New Capabilities

None. This extends the existing profile submission, editing, and admin review capabilities.

### Modified Capabilities

- `member-profile-submission`: permit correction and resubmission only after `CHANGES_REQUESTED`; retain saved-revision review, eligibility, privacy, and pending behavior.
- `member-profile-editing`: present feedback and the new correction draft in the existing My Profile sections while keeping other decided states read-only.
- `admin-profile-review`: identify resubmissions, display previous feedback and revision comparison, and decide the latest immutable pending revision.

## Impact

- **Web:** My Profile correction entry, editor/review/pending states, and admin queue/detail presentation.
- **API:** owner-only correction transition and revision creation, existing save/submit extensions, admin revision comparison data, and OpenAPI updates.
- **Database:** use the existing profile, revision, and decision records if they support the immutable history contract; add a migration only if inspection during implementation shows a schema gap.
- **Privacy:** correction drafts and resubmissions remain undiscoverable until the new submitted revision is explicitly approved. Contact details and owner-only feedback stay private.
