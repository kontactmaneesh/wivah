# Proposal

## Why

The repository spells the product Wivah in the interface and verification templates, while the domain is wivaah.com. The agreed public spelling is Wivaah.

## What Changes

- Use Wivaah for displayed and accessible names across public, member, admin and preview journeys, page metadata, errors and verification messages.
- Share the display name across these surfaces and preserve both existing tagline variants.
- Change existing profile labels to Wivaah ID while preserving who can see each code and its exact value. Preserve internal wivah identifiers and historical records.
- Align current product references and document the sender display name. Keep live email delivery parked per [launch readiness](../../../docs/IMPLEMENTATION_STATUS.md).

## Capabilities

### New Capabilities
- `public-branding`: Consistent product naming across interfaces and communications.

### Modified Capabilities
- `member-interests`: Display the stable profile identifier as Wivaah ID.

## Impact

React, Vite HTML, NestJS email templates, shared configuration and current documentation are affected. Existing API fields and stored values remain compatible. Follow the [design system](../../../docs/02-architecture/UI_Design_System.md) and [product decisions](../../../docs/DECISION_LOG.md). The owner confirmed the spelling and scope. The public name is settled. Deployment sender configuration remains an operational check. The existing OTP pilot, delivery suppression, addresses and domain routing stay intact.
