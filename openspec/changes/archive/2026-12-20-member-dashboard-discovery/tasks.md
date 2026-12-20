# Tasks

## 1. Review and approval

- [x] 1.1 Review the final mockup, proposal, both delta specs and design, including Bride default, public projection, and three-item navigation. Record the approval in the decision log and note that OTP, publishing and interactions remain deferred.

## 2. Shared member routes and layout

- [x] 2.1 Introduce the common member shell, functional route links and responsive menu for Dashboard, Discover Matches and My Profile. Connect existing account/session/logout controls and credentialed session revalidation on member-route entry and discovery/summary requests. Confirm active-route indicators, direct-route access, rejected-session redirect, retryable service-error state and mobile/keyboard navigation.
- [x] 2.2 Integrate the existing profile-management page and separate development demo entry points. Confirm own-draft save/read-back, primary selection, expiry and signed-out access still work and the demo is isolated. Update the active password-pilot navigation scenario and related planning/docs to describe the approved navigation and public browsing boundary.
- [x] 2.3 Apply common alignment and existing semantic typography, color, control and spacing roles to the member shell and profile page. Remove superseded member-page overrides where necessary. Check shared content edges and computed font roles at desktop and mobile widths; preserve the current UI design guide and record any relevant changes there.

## 3. Member dashboard

- [x] 3.1 Implement the approved compact welcome and combined progress card with the saved display name, actual private/draft status, required-field count and missing-field labels. Reuse completion predicates with the editor, verify 0%, newly registered 50%, conditional values and 100% against server results, and distinguish optional improvements.
- [x] 3.2 Connect the single primary profile action to the same saved draft and Explore Profiles when complete, with appropriate noneditable, absent-profile, loading and retry states. Verify save then return to dashboard updates the progress, a noneditable profile without a draft revision shows unavailable progress, and 100% does not submit or publish the draft.
- [x] 3.3 Render up to three currently eligible public summaries using existing search and card presentation. Support View all profiles and View summary navigation, actual result counts, approved label, labeled fixture images and neutral fallback. Verify populated, fewer-than-three, empty and failed preview states, including continued access to the member's own profile. Record dashboard coverage in implementation status.

## 4. Discover Matches and summary flow

- [x] 4.1 Build `/member/discover` with the existing public-search filters, initial Bride category, Groom option, pagination and results. Verify apply/change/reset filters, page changes, loading, no results, stale request handling, invalid inputs and retry against the approved route contract.
- [x] 4.2 Reuse the existing public summary content in `/member/discover/:profileId` with the member shell and appropriate back link. Verify opening from preview and search, return with preserved filters/page, direct URL and refresh, not-found and service failure states; keep original guest summary behavior working.
- [x] 4.3 Add the active-creator-account check to both existing public endpoints without changing the response contract. Verify both member discovery surfaces use the server's approved public projection, including exclusion of inactive-account, unpublished/private/registered-only profiles and restricted fields, neutral photo fallback, explicit AI fixture disclosure, and no pilot write or contact actions. Exercise known fictional fixtures or controlled test data only. Update PRD and implementation status with the scope, routes, covered discovery cases and the outstanding production approved-photo eligibility requirement.

## 5. Integration verification and implementation record

- [x] 5.1 Compare the implemented dashboard with `dashboard-mockup.png` and the approved design system. Check the full member route/state matrix at 1280 and 390 CSS px, 320 px reflow, 200% text resize, text spacing, long content, contrast, labels, keyboard focus, accessible status feedback, blocked fonts and reduced motion. Record observed results and any unverified manual/assistive-technology checks explicitly.
- [x] 5.2 Exercise register or log in → dashboard → My Profile → save → dashboard → Discover Matches → View summary → back → sign out, including refresh and session expiry. Confirm public guest search and the isolated demo still work. Use disposable fictional accounts and clean up only those fixtures; run the relevant existing password-pilot checks, workspace builds and `git diff --check`.
- [x] 5.3 Reconcile actual delivery against both delta specs and approval decisions; update `docs/IMPLEMENTATION_STATUS.md` with passed checks, remaining items, and local/pushed state, and confirm the implementation record distinguishes the public browse milestone from future personalized recommendations and member interactions.

## Workflow follow-up

- Verify the completed change with OpenSpec Verify, review and sync the approved specs, and archive after review. Use the normal branch and commit/push workflow.
