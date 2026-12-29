# Proposal

## Why

A private shortlist gives the other member no indication of interest. Members need to recognize each other, respond and track mutual interest safely.

## What Changes

- Introduce stable Wivah IDs, recipient-specific previews, profile actions and an Interests destination with Received and Sent tabs.
- Support sending, accepting, declining and withdrawing with privacy checks and duplicate prevention. After withdrawal, the sender must wait 72 hours before sending to that same profile again. The recipient can initiate immediately and the original sender can respond.
- Keep contacts private under the [open phone decision](../../../docs/DECISION_LOG.md#2026-12-29--phone-number-sharing-after-mutual-interest-open). Resolve blocking and impersonation reporting before real-member rollout.

## Capabilities

### New Capabilities

- `member-interests`: Owner-managed interest exchange between eligible profiles.

### Modified Capabilities

None. Existing discovery and shortlist routes provide entry points under the new capability.

## Impact

React member navigation and summaries, NestJS member authorization, OpenAPI and Prisma migrations. Follow [PRD §5.5](../../../docs/01-product/PRD.md), [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md), [API §9](../../../docs/04-api/ADD.md) and [database integrity](../../../docs/03-database/DDD.md).
