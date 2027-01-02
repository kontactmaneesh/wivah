# Proposal

## Why

Members must revisit Interests to discover a new request or acceptance. A private inbox action can take them directly to the right conversation between profiles while respecting current access.

## What Changes

- Deliver “Interest received” to the receiving owner and “Interest accepted” to the original sender through the existing bell and inbox.
- Open the exact Received or Sent entry after checking access. Show a safe unavailable state when a request has been withdrawn.
- Recover missed deliveries after restart and prevent duplicates. Keep contact and profile details private.
- Proposed defaults for approval are automatic in-app delivery from activation, retained generic history and suppression of undelivered requests withdrawn before recovery. Exclude rejection, withdrawal and contact-change alerts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-notifications`: Extend the existing private inbox with interest events and authorized interest navigation.

## Impact

Extend the NestJS interests and notifications modules, Prisma schema, PostgreSQL indexes, REST target contract and React Interests page. Use existing infrastructure at zero additional service cost. Follow the [interest pilot and notification decisions](../../../docs/DECISION_LOG.md), [interest rules](../../specs/member-interests/spec.md) and [inbox contract](../../specs/member-notifications/spec.md). The owner approved these defaults before implementation.
