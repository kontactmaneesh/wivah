# Proposal

## Why

The signed-in dashboard currently concentrates on a private draft and lists six unavailable destinations. The approved final dashboard mockup makes the page a useful starting point for both completing a profile and exploring eligible candidates, with a separate place for manual search.

## What Changes

- Show three active destinations in the signed-in sidebar: Dashboard, Discover Matches and My Profile. Use a consistent member header, sidebar, account menu and active-route indicator across these pages.
- Follow the final mockup: compact personalized welcome, one combined profile-completion and missing-fields card, one Continue My Profile action when required fields remain, and a three-card preview titled Explore approved profiles.
- Calculate completion and the checklist from the saved primary profile's six required fields. Display optional education, career and About Me improvements separately. Keep the private draft status explicit, including after all required fields are complete.
- Add a signed-in Discover Matches page with the existing Bride/Groom, age, city and profession/education public filters, pagination, and public-summary viewing within the member journey. Use the existing public projection for this read-only local discovery milestone; validate the member session on protected navigation and reuse the public search API.
- Replace the six Coming soon sidebar placeholders for signed-in accounts with the approved three working destinations. Interests, shortlists, notifications, settings, profile publishing, recommendation ranking and member-only profile projections remain subsequent capabilities. OTP remains parked.
- Reuse existing search, public card/summary, profile and authentication logic where appropriate, with real API data and explicit development fixture image labels. Show useful loading, empty and retry states without substituting fictional results for unavailable API data.
- Retain the approved design system: Playfair Display display headings, Inter UI and card titles, existing typography roles, burgundy and cream semantic colors, aligned content edges, consistent spacing and responsive accessible controls. The final mockup defines layout, while the established design system defines type and color values.

## Capabilities

### New Capabilities

- `member-dashboard-discovery`: saved-profile progress, signed-in member navigation, public-profile preview and manual discovery.

### Modified Capabilities

- `accessible-ui-presentation`: accommodate intentional removal of unavailable sidebar entries, while preserving privacy, accessibility and existing demo disclosures; include discovery in the shared typography and responsive presentation contract.

## Impact

- Web: `App.tsx`, dashboard and profile-management features, a member layout/navigation and discovery feature, reusable landing search/cards/summary components, and shared styling.
- APIs: reuse `GET /api/v1/auth/session`, `GET /api/v1/profiles/me`, `GET /api/v1/profiles/search`, and `GET /api/v1/profiles/:profileId/public` with their existing contracts. Tighten the shared public eligibility predicate to exclude profiles whose current creator account is inactive, as required by the approved discovery policy. No new database model, migration, or member interaction endpoint is planned.
- Local scope: existing approved public fixtures support this development journey. The full production eligibility rules, including at least one approved photo before public discoverability, require the future photo/moderation milestone. They are not established by the presence of an AI fixture portrait or initials. Record that prerequisite before launch.
- Documentation: align PRD, decision log, implementation status, affected UI guidance and the still-active `interim-password-auth` change's pilot navigation scenario with the approved three-item sidebar. Do not alter auth or privacy policy beyond this public browsing journey.
- Approved sources: [decision log](../../../docs/DECISION_LOG.md), [PRD](../../../docs/01-product/PRD.md), [profile field specification](../../../docs/05-profile-specification/Wivah_Profile_Field_Specification_v1.0.md), [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md), [API design](../../../docs/04-api/ADD.md), [discovery decisions](../../../docs/09-discovery/Discovery_and_Matching_Decisions_v1.1.md), [UI design system](../../../docs/02-architecture/UI_Design_System.md), and [accessibility capability](../../specs/accessible-ui-presentation/spec.md).
- Proposed defaults for this milestone: use Bride initially as in existing guest browsing, identify the preview category in its supporting text, make Groom equally available in Discover Matches, use the first three eligible results for the preview, and preserve discovery filter state when opening and returning from a summary. No personalized ranking or automatic gender inference is implied. Future member-only access, expanded filters and recommendations remain open for their own changes.
