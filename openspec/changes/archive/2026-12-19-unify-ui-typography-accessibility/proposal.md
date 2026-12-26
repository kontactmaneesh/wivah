# Proposal

## Why

Wivah's fonts and brand direction fit the product, but inconsistent text sizes, faint supporting text, and conflicting global styles make its pages uneven and some controls hard to read. A shared presentation system will make the current guest, account, and member journeys readable and provide maintainable defaults for future pages.

## What Changes

- Preserve Playfair Display headings, Inter interface text, burgundy primary actions, and cream surfaces; define shared typography, semantic color, spacing, focus, and control tokens.
- Apply the system to all currently implemented routes and their loading, empty, error, selected, disabled, and feedback states. Include the full landing page, public summaries, password signup/login, signed-in dashboard, authenticated profile editor, demo dashboard/editor, and profile dialog.
- Correct the CSS layer/reset conflicts that override intended button/link colors, sizes, and weights.
- Establish frontend acceptance criteria based on relevant WCAG 2.2 AA requirements: contrast, keyboard operation, focus visibility, labels and feedback, text resizing, text spacing, and reflow. This change's checks do not represent a full site conformance certification.
- Reuse small semantic controls and field/feedback patterns where repetition exists; migrate both legacy CSS and Tailwind consumers to common tokens.
- Record coverage and verification, including signed-in screens, in the implementation record after implementation.

## Capabilities

### New Capabilities

- `accessible-ui-presentation`: consistent readable typography, accessible controls and feedback, and responsive presentation across existing Wivah pages.

### Modified Capabilities

None. The durable OpenSpec capability inventory is currently empty.

## Impact

- Frontend: `apps/web/src/styles.css`, font loading in `apps/web/index.html`, existing feature components, and a small shared UI layer under `apps/web/src/components/ui/` where justified.
- Implementation documentation: add a reusable UI guidance document and link it from architecture/contributor guidance; update implementation status when work is completed.
- Existing routes, account access, privacy projections, and database/API contracts retain their behavior. OTP remains parked; no new product features or delivery setup are part of this proposal.
- No new runtime UI framework is proposed. Any browser testing dependency must be justified separately in the implementation review.
- Sources: [architecture and visual direction](../../../docs/02-architecture/SDAD.md#15-public-and-member-frontend), [approved decisions](../../../docs/DECISION_LOG.md), [implementation status](../../../docs/IMPLEMENTATION_STATUS.md), and [repository guidance](../../../AGENTS.md).
- Proposed defaults, including text sizes and control dimensions, await review with this change. No unresolved product decision blocks planning; reference screenshot appearance is retained while readability improves.
