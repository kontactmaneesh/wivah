# Verification record

## Shared UI foundation (tasks 1.2–1.4)

- `npm run build --workspace=@wivah/web` passed after token, cascade-layer, shared-control, and representative-consumer changes.
- `git diff --check` passed.
- Local Chrome audit at 1280 and 390 CSS px confirmed Inter and Playfair Display loaded on tested screens, no rendered text below 12 CSS px, and no measured solid-background text pair below 4.5:1 in the audited pages. This automated sample is not a complete contrast or WCAG conformance audit.
- Shared-control source review confirms native button attributes and refs are forwarded; `busy` disables duplicate activation and exposes `aria-busy`; `FormField` associates label/help/error and exposes `aria-describedby`/`aria-invalid`; `FeedbackMessage` exposes `role="alert"` for errors and `role="status"` for success/info.

## Public landing page (task 2.1)

- Reviewed the entire landing page in local Chrome at 1280 and 390 CSS px, including header/navigation, hero, guest filters, profile cards, How It Works, privacy section, and footer.
- At both viewports the page reflowed without ordinary horizontal page scrolling. The reported document width was viewport width minus Chrome's vertical scrollbar where applicable.
- The loaded font families were Inter (400/500/600) and Playfair Display (600). The rendered page had no text below 12 CSS px and the audit found no failing text contrast pair on solid backgrounds.
- Search with an unmatched city displayed the empty state with `role="status"`. A temporary browser-only rejected search request displayed the error state with `role="alert"` and a reachable **Try again** action. No data or API configuration was changed for this failure-state check.
- A keyboard Tab on the landing page focused the home link with a visible 3 px outline. Header actions and footer/navigation controls use the shared button treatment and 44 px minimum target height.
- The landing page build passed after migration. 320 px reflow, 200% resize, text-spacing overrides, and keyboard/screen-reader operation are tracked under cross-page acceptance tasks 4.1–4.2.

## Demo dashboard and profile dialog (task 3.3)

- Local Chrome at 1280 and 390 CSS px found all four recommendation cards, the right-hand dashboard aside, and the sample-profile disclosure.
- **View profile** opened a dialog with a valid accessible title and initial focus inside. Ten repeated Tab key presses stayed within the dialog (the dialog has one focusable close control). The portrait has descriptive sample-image alt text.
- Escape and backdrop click both closed the dialog and restored focus to the invoking **View profile** button. No page overflow was detected at either width.

## Demo profile editor reflow and sections (task 3.4; cross-page task 4.1)

- Local Chrome selected all ten profile sections and confirmed that each selected navigation button matched the displayed section heading. The photo picker showed a temporary `sample-preview.jpg` filename; no image was uploaded.
- The editor was checked at 1280, 390, and 320 CSS px. After the 320 px check exposed overflow in the navigation/action layout, the section list and footer actions were made responsive. All ten sections then fit without horizontal page scrolling; visible editor buttons meet a 44 CSS px minimum at 1280 and 390 (they grow to 65 px when text wraps at 320).
- Text-spacing overrides (letter spacing 0.12em, word spacing 0.16em, line height 1.5, paragraph spacing 2em) and a 200% root text-size increase were applied to landing, signup, login, signed-out dashboard/profile routes, and both demo routes at 320 CSS px. The final sweep found no horizontal overflow. The landing hero, trust pills, match reasons, profile form controls, and section headings received wrapping fixes based on these checks.
- A later isolated Chrome run used the live web and API on ports 5173 and 3000. It selected each of the ten sections, checked the selected heading and section index, previewed a local filename without uploading the image, saved a temporary About Me value, confirmed the value in PostgreSQL and after a page reload, then checked the reset confirmation. The original demo record was snapshotted and restored exactly in a `finally` path. The earlier reflow and contrast checks above apply to this same editor.

## Cross-page accessibility spot checks (task 4.2)

- The 320 px reflow/text-spacing sweep found a `<main>` landmark and one `<h1>` on landing, signup, login, signed-out dashboard, signed-out profile list, demo dashboard, and demo profile routes. Representative routes had no unnamed buttons.
- A simulated `prefers-reduced-motion: reduce` setting reduced transition and animation durations to `0.00001s` on signup, signed-out dashboard, and demo routes. CSS font fallback stacks were exercised on those routes; fallback families resolved to Arial/Georgia without horizontal overflow.
- Representative keyboard checks found visible focus on landing/auth controls and verified the dialog focus/close paths above. Browser checks found minimum 44 px editor action targets at desktop and mobile widths. Shared form controls associate labels, help, and validation errors with inputs; the live member save-failure check confirmed `aria-invalid`, `aria-describedby`, and an error alert. Save success is exposed as a status. No automated accessibility scanner or manual VoiceOver run was performed. This is a spot check, not a WCAG conformance claim; a full assistive-technology and browser-zoom pass remains a prelaunch follow-up.
- A final isolated Chrome check blocked the external web fonts and enabled reduced motion. Landing, signup, login, demo dashboard, demo editor, and signed-out member profiles each retained one main landmark and one top-level heading, had no unnamed button/link in Chrome's accessibility tree, had no horizontal overflow at 1280 CSS px, and exposed a visible first Tab focus within the viewport. A 2x Chrome page-scale check passed. The accessibility tree is evidence for exposed names and roles; it does not substitute for listening with VoiceOver. Native browser zoom and manual VoiceOver remain prelaunch QA, outside the checked spot-test scope.

## Live member acceptance and remaining limits (tasks 3.1, 3.2, 4.3)

- A fresh fictional account was registered through the live browser at port 5173 against the API and PostgreSQL at port 3000/5432. The dashboard showed the entered display name, private draft, completion state, and Coming soon sidebar items. My Profile loaded the account's own draft; changing the display name produced a success status. An invalid height produced a server validation failure with an alert and an error associated with the height input. Returning to the dashboard fetched the saved display name from the API. Sign out returned to login, and opening My Profile signed out showed the login action. The disposable account, its draft, and its session were removed afterward.
- The authenticated profile source review confirms the empty-state and noneditable-state branches, disabled fieldset/save control, and retryable dashboard error state. A second live browser pass used only a disposable account: it set its revision temporarily to a noneditable status and confirmed the editor and Save action were disabled; it then set the test profile to an excluded status and confirmed the empty private-draft state. It restored the fixture state before sign-out and deleted the disposable account/profile afterward. Long-text wrapping was covered in the earlier responsive/text-spacing sweep. Session-expiry/CSRF/logout behavior passed in the existing six-check password-pilot integration suite using a separate temporary database, which was dropped by the suite.
- `npm run build` passed for the API and web workspaces. The six password-pilot checks passed (6/6). `git diff --check` passed. These checks apply to the local uncommitted working tree on `dev`.
- The 200% check used an enlarged root text size at a 320 CSS px viewport, which is a strong reflow check but is not a manual browser-zoom session. Full browser-zoom and assistive-technology review remain outstanding.
- Work remains local and uncommitted; review and branch workflow are still required before sharing it.

## Public profile summary (task 2.2)

- Local Chrome rendered the public summary using a temporary browser-only API fixture at 1280 and 390 CSS px. Long name, headline, facts, and about text wrapped without ordinary horizontal overflow. Headline and about text computed to 16 px; the public-summary disclosure and illustrative-image notice remained visible; the view did not display a full birth date.
- Browser-only 404 and unavailable responses produced the expected `Profile not found` status and `Profile summary unavailable` alert with a **Try again** action. A pending browser-only request rendered `Loading profile summary` as a status.
- Reviewed `apps/api/src/profiles/public-profiles.service.ts`: the guest projection returns only approved/publicly visible summary fields, derives age from birth date, and does not return full date of birth or contact fields. Existing service policy and routes were not changed by this presentation migration.
- The browser audit ran in a restricted environment that could not reach host localhost, so this check used an isolated browser fixture and did not modify database records. A later host-side request confirmed the API health endpoint on port 3000 returns HTTP 200; live database/API integration was still not part of that earlier UI check.

## Password signup and login (task 2.3)

- Local Chrome used temporary browser-only responses for the password-pilot policy, signup/login, and dashboard profile request. The signup email and mobile choices switched the identifier to the matching label/type; all signup controls had associated labels, and date-of-birth help was referenced by `aria-describedby`. Selecting **Self-described** displayed the associated description field.
- A four-character password showed the expected validation alert and made no register request. During simulated registration and login requests, submit buttons were disabled and exposed `aria-busy="true"`. A simulated successful email signup navigated to `/dashboard`; a simulated mobile login failure was exposed through `role="alert"`.
- Tab order proceeded through the home link, identifier channel, email, password, display name, gender, date of birth, and submit control; focused controls showed a 3 px outline. This browser-fixture check did not exercise live signup/login or create database records. OTP components and behavior were not changed.

## OpenSpec Verify review (2026-12-19)

The `openspec-verify-change` workflow was installed and used for this review. The pinned CLI reported 15 of 15 tracked tasks complete, and `openspec validate unify-ui-typography-accessibility --strict` passed. This review also read the proposal, delta spec, design, code changes, and the route/state evidence above.

| Dimension | Result |
| --- | --- |
| Completeness | 15/15 tracked tasks checked; all six added requirements have implementation evidence. |
| Correctness | Six requirement implementations and all eleven scenario pathways were mapped to code and recorded checks. Manual VoiceOver and native browser zoom behavior are **not verified**. |
| Coherence | The main design decisions are followed: shared tokens, layered CSS, small UI controls, responsive layout, and preserved access/privacy. Some profile components still repeat raw brand color values. |

**Critical:** None found in the checks that ran.

**Warnings:**

- Native 200% browser zoom and an actual VoiceOver session remain unverified. The earlier root text enlargement, 2x Chrome page scale, keyboard, and accessibility-tree checks are useful evidence but do not replace those manual checks. Complete a native zoom and VoiceOver pass on the route/state matrix in `design.md` before treating accessibility acceptance as fully verified.
- The contrast audit sampled solid-background text pairs and representative states; it did not measure every tinted surface, image overlay, and focus/state boundary in the spec. Complete the remaining pair-by-pair contrast review before a full WCAG conformance claim.

**Suggestion:** The UI guide asks components to consume semantic color tokens, but `ProfileDraftForm.tsx` and `ProfileManagementPage.tsx` still contain repeated raw brand hex values. Replace these with shared token utilities or variables during the next profile presentation cleanup; recheck selected, error, and focus states afterward.

**Assessment:** No critical issue was found. The manual accessibility and exhaustive contrast checks above are not verified, so this report does not claim full accessibility sign-off or archive readiness. The change remains local and uncommitted.
