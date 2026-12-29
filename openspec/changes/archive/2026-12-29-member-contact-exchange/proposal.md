# Mutual contact sharing after acceptance

## Why

Members who accept an interest currently have no way to contact each other through Wivah. The product owner wants both participants to see each other's available account contacts as soon as the recipient accepts.

## What Changes

- Preview the member's own contact values before sending and accepting. Sending authorizes sharing on acceptance. Accepting unlocks access in both directions.
- Show View contact details in Sent and Received. Share email, mobile or both regardless of login method, with one field sufficient. Defer verification checks and labels for this pilot.
- Require fresh agreement from both participants for interests created under the previous privacy promise.
- Update the MVP scope recorded in the [decision log](../../../docs/DECISION_LOG.md), [PRD](../../../docs/01-product/PRD.md) and [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md). Messaging stays deferred.

## Capabilities

### New Capabilities

### Modified Capabilities

- `member-interests` — add consent, mutual access and protection of historical interests.

## Impact

React member confirmation and lists, NestJS interest routes, Prisma consent records, OpenAPI and privacy documentation. Contact change notifications are specified separately in the [Notifications backlog](../contact-change-notifications/proposal.md).
