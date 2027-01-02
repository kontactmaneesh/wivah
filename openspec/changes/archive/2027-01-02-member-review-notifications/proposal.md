# Proposal

## Why

Members currently have to revisit My Profile to discover a decision. A private inbox gives owners a record of what happened, confirms a correction reached review and takes them directly to the current action.

## What Changes

- Notify the owner in-app on profile approval, changes requested, rejection and confirmed correction resubmission.
- Add a member header bell, unread count, recent dropdown and responsive Notifications inbox with All and Unread filters, individual and bulk read controls and retained history.
- Open the relevant My Profile section after checking current ownership and revision. Keep private reasons on that page.
- Share delivery, history and read state across future interest, guardian and contact-change producers. Those events require separate changes.
- Keep delivery in the existing app. Exclude email, SMS, WebSockets and additional infrastructure.

## Capabilities

### New Capabilities

- `member-notifications` covers recipient-only history, review events, read state and accessible navigation. Coordinate with the [contact-change delta](../contact-change-notifications/specs/member-notifications/spec.md) which also targets this capability. Merge these base requirements first and preserve the separate contact scenarios.

### Modified Capabilities

None. Existing review permissions and lifecycle rules continue to govern every action.

## Impact

React member layout, inbox and profile selection, NestJS admin and submission transactions, notification module, Prisma/PostgreSQL and /api/v1 OpenAPI. Follow the [review pilot](../../../docs/DECISION_LOG.md#2026-12-24--local-administrator-review-pilot-approved-implemented-locally), [correction decision](../../../docs/DECISION_LOG.md#2026-12-26--member-corrections-and-resubmission-approved), [privacy rules](../../../docs/06-privacy/) and [API design](../../../docs/04-api/ADD.md#11-consent-and-notifications).

Approval covers the proposed defaults of automatic in-app delivery for these four events, forward-only history, and retention across reads and later revisions. Account deletion and general retention periods remain open under project policy. Future event preferences require their own decision.
