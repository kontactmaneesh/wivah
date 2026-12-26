# Design

## Context

See [proposal.md](proposal.md) for motivation. Wivah imports Tailwind v4 in `styles.css`, then declares unlayered resets and feature rules. `button { color: inherit }`, `a { color: inherit }`, and `button, input { font: inherit }` outrank layered utility styles, producing dark text on burgundy controls and unexpected button sizing. Legacy feature classes and profile Tailwind utilities also use separate size scales.

The 2026-12-19 browser review confirmed loaded Inter/Playfair fonts, 6–11 px supporting text, insufficient secondary-text contrast, and 320 px overflow caused by the 360 px body minimum. The full landing page, public summary, signup/login, demo dashboard/dialog, basic/education demo sections, and signed-out member states were inspected. Authenticated dashboard/editor rendering, remaining demo sections, focus behavior, text spacing, and 200% resizing need explicit implementation verification. Temporary audit scripts/screenshots are supporting observations, not durable tests or proof of complete accessibility.

## Goals / Non-Goals

**Goals:** One presentation source of truth usable by Tailwind and existing CSS; small reusable semantic controls; complete current route/state coverage with measurable checks.

**Non-Goals:** A new visual brand, a large generic component framework, product journey changes, new profile fields, backend/storage changes, or OTP work. Shared styling may reach a dormant legacy screen, but this change does not reactivate or extend it.

## Decisions

### 1. Define semantic tokens and a documented type scale

Use CSS custom properties exposed through Tailwind `@theme` for fonts, text roles, colors, spacing, radii, control heights, and focus treatment. Both custom CSS and utilities consume those values. Add `docs/02-architecture/UI_Design_System.md` during implementation and link it from the documentation index and contributor/architecture guidance.

| Role | Proposed default | Weight |
|---|---|---|
| Hero heading | Responsive 32–44 px | Playfair 600 |
| Page heading | Responsive 28–36 px | Playfair 600 |
| Section heading | Responsive 22–28 px | Playfair 600 |
| Profile/card name | 16–18 px | Inter 600 |
| Body and form values | 16 px, line height 1.5–1.6 | Inter 400 |
| Labels, navigation, buttons | 14–16 px | Inter 500 |
| Secondary description/help | 14 px | Inter 400 |
| Compact badges/captions | 12 px minimum | Inter 400/500 |

Store sizes in rem, using the browser's default root size rather than a fixed root pixel size. Small labels must not be used to hide essential instructions. Keep `#332F30` for strong text, `#625D5E` for readable secondary text, and `#70283F` for primary actions. Define a light foreground on primary surfaces. Measure every semantic pair, including status, outline/focus, and tinted backgrounds; decorative gold is not a default text color.

Alternative: change font families or lighten all text. This would disrupt the accepted brand and would not fix undersized text or contrast.

### 2. Resolve the CSS cascade before migrating pages

Move resets to `@layer base` and shared/feature rules to an intentional `@layer components` structure so utility overrides have predictable precedence. Scope special cases to components and remove superseded font/color overrides rather than adding `!important` patches. Retain equivalent control behavior while validating selected, disabled, hover, and focus states. Do not combine the migration with unrelated layout rewrites.

Alternative: append page-specific fixes to the existing stylesheet. That would perpetuate the collision causing the current bugs.

### 3. Share repeated controls without hiding semantics

Extract only demonstrated repetition into `apps/web/src/components/ui/`: action button/link variants, field label/help/error structure, and feedback/status presentation. Accept native HTML attributes, refs, accessible names, and state props. Navigation remains an anchor/router link; actions remain buttons. Keep domain data, API calls, and business logic in feature modules. Ordinary headings can use shared styles directly; avoid wrapping every text node in a component.

Alternative: introduce a full UI framework or duplicate controls per feature. The existing React/Tailwind stack can solve this with a smaller maintenance burden.

### 4. Adapt layouts to readable text

Remove the global 360 px floor. Let navigation wrap or use the existing mobile menu; let cards reduce column counts and form rows stack. Replace restrictive heights with minimum heights and wrapping where content may grow. Keep important names and notices readable; provide access to complete content where intentional truncation remains. Keep native dialog focus behavior and verify focus restoration and scrolling. Respect reduced motion and include visible focus styling for links, inputs, buttons, and mobile/account controls.

Use 44 px minimum height for primary buttons and inputs. Icon buttons target 44 by 44 px; smaller inline controls must meet WCAG 2.2 minimum target sizing or spacing exceptions. Supporting text can wrap rather than shrink.

### 5. Verify a route and state matrix

| Surface | Required coverage |
|---|---|
| `/` | Header, hero, every filter, profile cards, pagination, How It Works, privacy section, footer; loading/empty/error |
| `/profiles/:profileId` | Public facts, image disclosure, actions; loading/not-found/error |
| `/register`, `/login` | Both password identifier channels, conditional signup fields, validation, busy/error |
| `/dashboard` | Signed-in name, menu/logout, progress, Coming soon; loading/error/session expiry |
| `/member/profiles` | Signed-in draft editor, profile selection where available, incomplete/noneditable draft, field help, save success/failure, signed-out prompt |
| `/demo/dashboard` | Cards, sidebar, mobile/account controls, activity, all dialog content and close paths |
| `/demo/profiles` | All ten sections, selected state, progress, save/reset feedback, photo filename preview |

Check desktop 1280 px and mobile 390 px, then 320 px reflow, 200% browser zoom/text resizing, and the specified text-spacing overrides. Open a public summary on mobile too. Exercise keyboard-only operation, accessible names and announcements, font fallback, long display names/content, and reduced motion. Use disposable fictional accounts for signed-in verification and clean up only those fixtures; never substitute demo results for real member coverage.

Use browser computed-style/contrast checks plus manual keyboard and screen-reader checks. If an accessibility scanner is available, use it as supporting evidence; it does not replace those checks. Record passes, failures, viewport, and outstanding limitations per surface. Reuse existing build/test commands and add only focused regressions for the cascade, semantic controls, and access-sensitive journey.

## Risks / Trade-offs

- Larger type increases page height and reduces visible card density → reflow grids and preserve readable values rather than shrinking text.
- Moving CSS into layers may reveal other inherited defaults → migrate incrementally and inspect each route/state before removing old rules.
- Shared controls can accidentally drop event/ref/ARIA behavior → forward native attributes and verify focus, busy/error behavior, and navigation.
- Web-font failure changes metrics → preserve existing fallbacks and test blocked font requests; no new font dependency is required.
- Scanner coverage is incomplete → keep manual checks and avoid claiming whole-site WCAG certification from this change.

## Migration Plan

1. Review the proposed defaults and acceptance scenarios; record approval before implementation.
2. Introduce tokens, cascade layers, and repeated controls; migrate public, account, member, and demo surfaces in reviewable steps.
3. Verify the full matrix and existing register/login/save/logout journey. Backend authorization and database/API contracts require no migration.
4. Document usage rules and actual results; update the decision log and implementation status after the approved work is implemented, distinguishing local from pushed work.
5. Roll back frontend commits if a regression occurs. No persistent account/profile data rollback is needed for this presentation-only change.

References: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), especially 1.3.1, 1.4.3, 1.4.4, 1.4.10–12, 2.1.1–2, 2.4.7/11, 2.5.8, 3.3.1–2, and 4.1.2–3. Text-size floors above are proposed Wivah product standards, not WCAG minimum font sizes.
