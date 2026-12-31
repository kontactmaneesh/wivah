# Wivaah UI Design System

Status: approved implementation baseline, 2026-12-19. The shared UI migration is in progress; see [`IMPLEMENTATION_STATUS.md`](../IMPLEMENTATION_STATUS.md) and the [OpenSpec change checklist](../../openspec/changes/unify-ui-typography-accessibility/tasks.md) for page coverage and verification.

## Brand and type

Keep the existing Wivaah identity: Playfair Display for display headings, Inter for interface text, burgundy primary actions, and warm cream surfaces. `apps/web/index.html` loads the two fonts; `apps/web/src/styles.css` defines their fallbacks and semantic `@theme` tokens. Browser-default root sizing stays at `100%` so browser text resizing continues to work.

| Role | CSS/Tailwind token | Default |
|---|---|---|
| Compact caption or badge | `--text-caption` / `text-caption` | 12 px minimum |
| Secondary information | `--text-secondary` / `text-secondary` | 14 px |
| Form labels and actions | `--text-label` / `text-label` | 14 px minimum, Inter 500 |
| Body, inputs and form values | `--text-body` / `text-body` | 16 px, Inter 400, line-height 1.5 or more |
| Profile/card title | `--text-card-title` / `text-card-title` | 18 px, Inter 600 |
| Section heading | `--text-section-title` / `text-section-title` | 24 px, Playfair Display 600 |
| Page heading | `--text-page-title` / `text-page-title` | Responsive 28–36 px, Playfair Display 600 |
| Hero heading | `--text-hero-title` / `text-hero-title` | Responsive 32–44 px, Playfair Display 600 |

Use the role token instead of adding another one-off font size. Do not reduce the role floors at smaller viewports; wrap or reflow the layout instead. Compact labels remain at least 12 px and should not contain essential instructions. Keep paragraphs readable at the body or secondary role, based on their importance.

## Color roles

Use semantic variables from `@theme` rather than repeating raw brand values in CSS. Current roles include `canvas`, `surface`, `surface-soft`, `ink`, `muted`, `outline`, `primary`, `primary-dark`, `on-primary`, `champagne`, `focus`, `success`, and `error`.

| Pair | Intended use | Measured contrast |
|---|---|---:|
| `#332F30` on `#FAF7F2` | Main text on canvas | 12.0:1 |
| `#625D5E` on `#FAF7F2` | Secondary text on canvas | 6.0:1 |
| `#625D5E` on `#FFFDFA` | Secondary text on surface | 6.4:1 |
| `#70283F` on `#FFFDFA` | Burgundy links/actions on surface | 10.0:1 |
| `#FFFDFA` on `#70283F` | Text on primary action | 10.0:1 |

Check the rendered pair when text appears on a tint, image, gradient, disabled control, or overlay. Text normally needs 4.5:1 contrast; WCAG large text needs 3:1. Essential control boundaries and state indicators need relevant non-text contrast. Gold may decorate the interface, but should not be used as ordinary text on a light surface. Do not use color alone to communicate selected, error, or success state.

## Controls and feedback

- Keep actions as native buttons and navigation as links. Shared controls under `apps/web/src/components/ui/` should forward native attributes and refs and preserve caller-provided accessible names and state.
- Primary buttons and form controls target at least 44 px in height; icon-only actions target 44 by 44 px when practical. Other targets must meet WCAG 2.2 AA target-size or spacing exceptions.
- Every form control needs a programmatic label. Associate help and validation text with the field. Use an alert for actionable errors and a polite status region for save/load success; do not move focus solely to announce routine success.
- Busy controls expose their state and cannot be submitted twice. Disabled text may use the applicable WCAG exception, but must remain understandable.
- Provide a visible focus outline with sufficient contrast and offset. Dialogs need an accessible name, keyboard dismissal, contained focus while open, and focus restoration to their trigger.

## Layout, motion, and permitted exceptions

Support reflow at 320 CSS px, browser text resizing to 200%, and text-spacing overrides (line height 1.5, paragraph spacing 2em, letter spacing 0.12em, word spacing 0.16em) without losing content or actions. Ordinary page content must not need horizontal scrolling. Prefer wrapping, stacked fields, and fewer grid columns to shrinking text.

The signed-in member area uses only the active MVP destinations: **Dashboard**, **Discover Matches**, **Shortlisted**, and **My Profile**. Keep unfinished interests, notifications, settings, and support out of its working navigation until those flows exist. Any remaining Coming soon examples belong to demo or legacy previews, not additional actionable member destinations. Reuse the same header, content alignment, semantic type/color tokens, and responsive component styles across member routes and the member public-summary view. See the current route scope and implementation status in [`IMPLEMENTATION_STATUS.md`](../IMPLEMENTATION_STATUS.md) and [`SDAD.md`](SDAD.md).

Honor `prefers-reduced-motion` for nonessential animation. Decorative icons, disabled/inactive controls, and text embedded in a logo follow the WCAG exceptions that apply to them; they do not create a general exception for low contrast or tiny explanatory copy. Preserve sample-image labels, guest privacy, private drafts, and Coming soon states while styling.

## CSS layering and component maintenance

`styles.css` places browser resets in `@layer base`, shared feature styles in `@layer components`, and lets Tailwind utilities override those layers intentionally. Do not add `!important` patches to repair a cascade issue. Add semantic roles or tokens here and in `@theme` before adding another independent visual scale. Keep business rules in feature modules; shared controls should only own presentation and native accessibility behavior.

Use `ActionButton` for native button actions, with `busy` for an in-flight action. Use `FormField` to pair a label, help text, and field error with its input; pass the provided `id`, `aria-describedby`, and `aria-invalid` props to that input. Use `FeedbackMessage` for status or error announcements. Keep links as links, not button-shaped buttons.

```tsx
<FormField id="email" label="Email address" help="Use the address for your account." required>
  {(fieldProps) => <input {...fieldProps} type="email" autoComplete="username" required />}
</FormField>
<FeedbackMessage tone="success">Draft saved.</FeedbackMessage>
<ActionButton type="submit" busy={saving}>{saving ? 'Saving…' : 'Save draft'}</ActionButton>
```

## Verification scope

Review all active routes and their loading, empty, error, selected, disabled, and feedback states at 1280 px and 390 px; then check 320 px reflow, 200% text resize, spacing overrides, keyboard access, visible focus, font fallback, and reduced motion. Use browser-computed style and contrast checks with manual keyboard and screen-reader review. A scanner or a subset of routes is supporting evidence only and is not a claim of full-site WCAG certification.

See [SDAD section 15](SDAD.md#15-public-and-member-frontend) for frontend architecture and the [OpenSpec change](../../openspec/changes/unify-ui-typography-accessibility/proposal.md) for the current route/state acceptance matrix.
