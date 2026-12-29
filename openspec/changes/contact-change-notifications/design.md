# Design

## Context

Contact exchange already stores ongoing, policy-versioned consent per interest participant. Current contacts are read dynamically after bilateral consent. Notification delivery and account contact editing are not yet implemented.

## Goals / Non-Goals

**Goals:**

- Notify only counterparts on accepted interests with current bilateral consent when an account contact changes.
- Keep all actual contact values out of notification content.
- Make opening a notification return through the existing authorized interest journey.

**Non-Goals:**

- Define contact verification or consent rules.
- Select a delivery channel or notification preference policy before the broader Notifications feature decides them.
- Include contact values in notification content.

## Decisions

- Connect the account contact update event to the Notifications feature using a contact-change event that identifies the account and changed channel without copying old or new values into the notification payload.
- Resolve eligible interests from the persisted accepted status and both participants' current consent policy versions at notification processing time.
- Deliver one notice per eligible counterpart. Notification links identify the interest, and opening them uses the existing authenticated contact-details endpoint for fresh authorization.
- Keep delivery channel selection with the broader Notifications feature. The requirement remains channel-neutral.

## Risks / Trade-offs

- [Contact changes while notification delivery is delayed] → Resolve consent and accepted-interest state when processing the event and suppress notices if bilateral consent is no longer active.
- [Notification payload leaks a contact value] → Allowlist event fields and verify payloads contain only member and interest identifiers plus the changed channel.

## Open Questions

- The broader Notifications feature must choose supported delivery channels and member notification preferences before implementation.
