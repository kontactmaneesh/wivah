# Tasks

## 1. Review and shared foundation

- [x] 1.1 Review and approve the proposal, proposed size scale, route/state matrix, and accessibility scenarios before code changes; record approval in the decision log and reference the approved scope in implementation status.
- [x] 1.2 Implement semantic typography/color/control/focus tokens and intentional CSS layers; verify computed sizes, weights, and contrast on a utility-styled primary button, link, selected section, and input, with a focused regression check for the reset conflict.
- [x] 1.3 Add `docs/02-architecture/UI_Design_System.md` with tokens, role mapping, accessibility rules, and permitted exceptions; link it from `docs/README.md`, SDAD, and AGENTS.md, verifying every documented role maps to an implemented token.
- [x] 1.4 Extract repeated action, field/help/error, and status patterns into a small shared UI layer; verify native semantics, refs/attributes, accessible names, focus, disabled/busy state, and screen-reader announcements on representative consumers. Document usage alongside the tokens.

## 2. Public and account pages

- [x] 2.1 Migrate the entire landing page, including navigation, hero, search, cards, pagination, How It Works, privacy section, and footer; verify size floors, color pairs, keyboard focus, and loading/empty/error states at desktop and mobile widths. Record the public-page results with the change.
- [x] 2.2 Migrate public profile summaries and loading/not-found/error states; verify facts, disclosure overlays, actions, and long text on mobile as well as desktop, with guest privacy unchanged.
- [x] 2.3 Migrate password signup/login and conditional fields to shared controls; verify both identifier channels, field labels/help, validation and busy/error states, keyboard order, and successful dashboard navigation. Record these checks without adding OTP work.

## 3. Member and preview pages

- [x] 3.1 Migrate the authenticated dashboard, account/mobile menu, completion card, loading/error/session-expiry states, and Coming soon items; verify with a disposable signed-in account that its actual name and private draft status remain correct, and document the signed-in results.
- [x] 3.2 Migrate the authenticated profile list/editor and signed-out/noneditable/empty states; verify readable primary actions, associated field errors, save success/failure announcements, long text, and the unchanged save/read-back journey. Record coverage separately from the demo editor.
- [x] 3.3 Migrate the demo dashboard and profile dialog; verify every card/aside, accessible dialog naming, keyboard focus containment, Escape/close/backdrop paths, focus restoration, and readable image disclosures on desktop/mobile. Record dialog-specific checks.
- [x] 3.4 Migrate all ten demo profile sections, progress, selected state, photo filename preview, and save/reset feedback; verify section-by-section readability, primary button contrast, keyboard navigation, and existing persistence behavior. Record all sections checked and any exclusions.

## 4. Cross-page acceptance

- [x] 4.1 Exercise the complete design route/state matrix at 1280 and 390 px, 320 px reflow, 200% resizing, and text-spacing overrides; verify no lost content/actions and no ordinary horizontal page scrolling, with before/after evidence.
- [x] 4.2 Check font failure, reduced motion, keyboard-only navigation, visible/unobscured focus, target sizes, semantic headings/landmarks, and screen-reader labels/status across migrated pages; record manual results and any scanner findings without claiming untested conformance.
- [x] 4.3 Run `npm run build`, relevant existing journey checks, focused UI regressions, and `git diff --check`; confirm register/login → dashboard → My Profile → save → dashboard → logout still works, then remove only disposable verification fixtures.
- [x] 4.4 Reconcile actual delivery with the spec and UI guide; update implementation status with passed checks and remaining limits, distinguish local from pushed work, and verify every acceptance scenario has evidence or a clearly stated unresolved result.

## Workflow follow-up

- Review the implementation before committing/pushing under the user's normal branch workflow.
- Archive this change after implementation and review, then validate the resulting capability specification.
