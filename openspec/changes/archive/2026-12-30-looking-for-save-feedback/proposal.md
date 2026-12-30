# Proposal

## Why

When a member confirms or changes Looking For, the save request can take long enough that the disabled button alone does not clearly explain what is happening. A visible, announced progress state will reassure members that their choice is being saved and make the interaction understandable to assistive technology users.

## What Changes

- Show an in-progress label and status message while Looking For is being saved.
- Announce the in-progress state politely to assistive technology without moving focus.
- Keep existing success and failure feedback, and clear progress feedback when the request settles.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accessible-ui-presentation`: clarify that the Looking For save exposes perceivable, non-disruptive in-progress feedback to sighted and assistive technology users.

## Impact

- `apps/web/src/features/profiles/PartnerPreferencesEditor.tsx` and its UI tests.
- No API, persistence, or recommendation behavior changes.
