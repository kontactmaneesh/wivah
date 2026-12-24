# Proposal

## Why

Members can complete and save a private profile, but have no way to send it for review. A full draft therefore remains invisible to other members with no clear next step. This change adds the member submission journey while preserving the review and publication controls already planned for Wivah.

## What Changes

- Add a Review & submit action for an eligible saved draft, with a read-only preview of exactly the saved revision and explicit confirmation before submission.
- Validate eligibility on the server and atomically move the owned profile and revision from draft to pending review. Keep the submitted content private and read-only while pending.
- Show pending status, submission time, and appropriate next steps in My Profile and Dashboard after refresh or sign-in.
- Provide a member API endpoint for submission and extend the owner's profile read response to include pending content without exposing it through guest or member discovery.
- Keep admin queues and decisions, change requests, photo approval, and publication in later changes. Submission alone never makes a profile discoverable.

## Capabilities

### New Capabilities

- `member-profile-submission`: Saved-draft review, validation, confirmation, submission, and pending read-back for the profile owner.

### Modified Capabilities

- `member-dashboard-discovery`: Display accurate pending status and next action after submission while maintaining private browsing boundaries.
- `member-authentication`: Extend the local pilot's allowed member actions to submit an owned draft for review, without granting publication or member interactions.

## Impact

- React member profile and dashboard screens, including the authenticated profile client and status types.
- NestJS `/api/v1/profiles` owner reads and new submit route, with session, CSRF, and ownership enforcement; OpenAPI contract and focused tests.
- Prisma profile/revision state transitions using existing pending status and timestamp fields. No schema migration is expected; the design will confirm this and specify compatibility and rollback.
- Approved direction: [decision log](../../../docs/DECISION_LOG.md) and [profile field specification](../../../docs/05-profile-specification/Wivah_Profile_Field_Specification_v1.0.md). The current [implementation status](../../../docs/IMPLEMENTATION_STATUS.md) records this as planned. Open decisions about admin MFA and the full review/approval workflow remain deferred.
