# Design

## Context

The Partner Preferences editor uses one `saving` state for both the Looking For confirmation and preference saves. While that state disables the Looking For button and sets `aria-busy` on the editor, its label does not change and there is no in-progress status message for that action. Existing success and failure feedback is rendered after the request completes.

## Goals / Non-Goals

**Goals:**

- Make the pending Looking For save state visible and available to assistive technology.
- Keep focus in place and preserve the existing success, failure, and retry behavior.

**Non-Goals:**

- Change the API request, persistence, preference behavior, or recommendation refresh behavior.
- Redesign progress feedback for other saves or loading states.

## Decisions

- During `saveLookingFor`, change the button label to “Saving Looking For…” and render a nearby polite status message with the same meaning. The label provides immediate visual feedback while the status message supplies a live announcement.
- Keep the existing shared `saving` state and expose `aria-disabled` on the Looking For button while a request is pending. Native `disabled` removes keyboard focus in Chromium, so the click handler also uses a synchronous in-flight ref guard to ignore mouse, keyboard, or repeated activations without moving focus. The editor continues to expose `aria-busy`.
- Clear the progress status as the request settles, allowing the existing success or failure feedback to take its place. Add UI regression coverage for pending, success, and failure states, including the status role and retained focus.

## Risks / Trade-offs

- [The button label and live status may both be announced by some assistive technology] → Keep the status concise, use polite live semantics, and verify the rendered accessibility tree and keyboard focus.
- [An `aria-disabled` control remains focusable and can receive activation events] → Guard the save handler synchronously while the request is in flight and verify duplicate mouse and keyboard activation sends one request.
