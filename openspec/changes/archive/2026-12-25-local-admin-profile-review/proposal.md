# Proposal

## Why

Members can submit a profile for review, but no administrator can decide it, so completed local profiles remain invisible to other members. This change closes that local test journey while preserving the existing guest privacy boundary.

## What Changes

- Provision one local administrator, sign in through a separate admin page, and protect all admin actions with server-side role checks and sessions.
- Show a review queue, submitted revision, and decision history. Allow approval, request changes, or rejection; require a reason for the latter two and record an audit trail.
- On approval, publish the approved revision for **signed-in local test members only**. Keep guest search unchanged, and expose only permitted profile summary fields with an initials fallback when no approved photo is available.
- Show the owner the resulting status and feedback. An approved profile appears in local member discovery; a pending or declined profile does not.
- Preserve Wivah's established typography, color, layout, and accessibility rules across the admin screens.

## Capabilities

### New Capabilities

- `admin-authentication`: Local administrator provisioning, isolated sign-in, session, and authorization behavior.
- `admin-profile-review`: Review queue, decisions, audit, and publication transition.

### Modified Capabilities

- `member-authentication`: Allow the local pilot to display admin-approved profiles to signed-in members without allowing self-publication.
- `member-dashboard-discovery`: Include eligible approved, registered-user-only profiles in local signed-in discovery while preserving guest/public results and privacy.
- `member-profile-submission`: Show the owner an administrator's decision and feedback after submission.

## Impact

The change affects the React member and new admin routes, NestJS authentication/review/discovery modules, Prisma schema and migrations, `/api/v1` and OpenAPI, and local setup documentation. It builds on the approved 2026-12-23 profile-submission decision in `docs/DECISION_LOG.md` and the existing admin role/privacy documents.

**Pilot exception and open decisions:** Existing policy requires MFA for real admin access. Password-only admin access and member-only publication in this change are strictly for loopback/local development and must fail closed in deployed environments. Production admin MFA, real-user publication, photo moderation, and any guest visibility remain separate decisions. No password or secret is committed to source control.
