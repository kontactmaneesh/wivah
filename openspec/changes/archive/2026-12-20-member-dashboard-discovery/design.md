# Design

## Context

See [proposal.md](proposal.md) and the [approved final dashboard mockup](dashboard-mockup.png). `DashboardPage` currently branches between pilot drafts and demo-style cards. Its sidebar reads sample navigation and only My Profile and Dashboard are active for pilot accounts. `ProfileManagementPage` has a separate header. Public browsing already has React filters, pagination, card and summary views, and a server-enforced public projection. The profile API returns a primary profile and six-field completion count.

## Goals / Non-Goals

**Goals:** One consistent signed-in layout with reusable feature components; trustworthy saved-profile guidance and working public discovery; the approved dashboard composition with the existing visual and accessibility baseline.

**Non-Goals:** New authentication/OTP, publication, moderation, photo upload, member-only visibility or ranking, interactions, new API contracts or persistence.

## Decisions

### 1. Shared member shell and navigation

Add a member layout under the existing React feature structure and mount the routes through nested routing in `App.tsx`:

| Route | Purpose |
| --- | --- |
| `/dashboard` | Member home |
| `/member/discover` | Manual public-profile search |
| `/member/discover/:profileId` | Public summary in the member shell |
| `/member/profiles` | Existing own-profile management and draft editor |

Use the existing DashboardHeader and DashboardSidebar as starting components, replacing sample anchor navigation with actual active route links in the signed-in shell. Preserve the existing account dropdown/sign-out here or all devices, authentication responses, mobile menu, focus behaviour and API-enforced ownership. A credentialed `GET /api/v1/auth/session` gates member-route entry and revalidates before a discovery search or summary request (including retries and direct URL navigation), because public endpoints deliberately permit anonymous access. Handle 401/403 by clearing member state and routing to sign-in; handle network or server failures with retryable feedback. Never mount private content until session/profile reads are resolved. Use the existing session and `/profiles/me` contracts rather than introducing a new identity store. Keep `/demo/dashboard`, `/demo/profiles`, `/`, `/profiles/:profileId`, `/register` and `/login` working with their current access rules. Leave demo presentation in the development-only path. Alternative: each member page owns another sidebar and header. Shared layout avoids mismatched title, alignment, logout and mobile navigation.

### 2. Implement the final composition with approved design tokens

The reference image sets the relative order and hierarchy. Actual values come from authenticated API results; the pictured name, progress, and candidate portraits are examples.

| Region | Presentation |
| --- | --- |
| Header/sidebar | Wivah identity, member name and account menu; three navigation items; current-page indicator |
| Local pilot notice | Compact notice only for pilot accounts |
| Welcome | Concise personalized hero; existing decorative treatment; avoid a second profile action |
| Progress | One surface containing accessible progress ring, required count, status, missing fields, optional improvements and one primary action |
| Public preview | Heading and subtitle identifying the initial Bride category; View all profiles; up to three reusable cards with public summary facts, labeled images and equal-height actions |

Use the design system in `docs/02-architecture/UI_Design_System.md` and the existing `styles.css` semantic variables and CSS layers. Playfair Display 600 for headings (hero 32–44 px, page 28–36 px, section 24 px), Inter for all UI and card titles (18 px/600), body 16 px/1.5, labels/actions 14 px minimum and captions 12 px minimum. In particular, the mockup's serif card names are illustrative; implemented card names follow the established Inter card-title role. Maintain burgundy `#70283F`, warm cream `#FAF7F2`, charcoal `#332F30`, muted `#625D5E` and champagne accent roles through tokens, including existing hover, focus and on-primary colors. Avoid hard-coded one-off colors and type declarations.

Use the existing centered `.dashboard-main` content grid as the common member content container. Keep the same max width and responsive inline gutters across member routes; align the welcome, progress, preview heading, filters and result grids to its left/right edges. Use flexible tracks and consistent vertical gaps, align card fact/action rows, allow long text to wrap, and stack progress, search and profile cards at narrow widths. Use native links, shared controls, a visible focus ring and accessible status feedback. Preserve 44 px primary targets, 320 px reflow, 200% resize, text spacing, font fallback and reduced-motion behaviour. Alternative: copy mockup pixels and introduce a second style scale. Shared roles maintain visual continuity and accessibility across pages.

### 3. Derive progress and action from the saved primary profile

Use `getPrimaryProfile` and the server's completion total. Identify missing labels from the saved revision using the same six predicates as `profile-drafts.service.ts`: display name, gender (including conditional description), date of birth, marital status (including conditional details), country code and city. Reuse a frontend completion helper across dashboard and `ProfileDraftForm` to prevent UI drift, and verify it against the server's count. The percentage means required fields completed; the card must not suggest optional items affect the denominator. Show optional education, career and About Me suggestions only while missing. Refresh on returning to the dashboard after a saved edit; never compute progress from unrelated demo data.

Incomplete editable draft → Continue My Profile (opens the same primary draft); all required fields complete in an editable draft → Explore Profiles (opens discovery); noneditable status takes precedence → View My Profile; no profile → My Profile with the existing permitted creation/empty state. The local password pilot creates its initial private draft during signup and retains its restricted creation/publication permissions. Use actual status independently of completion. `/profiles/me` selects only draft revisions; if no draft revision is returned for a noneditable profile, show "Draft progress unavailable" and use a generic greeting when the display name is unavailable. Do not interpret its default zero-completion value as progress for a published revision. Approval or submission is outside this milestone. When profile read fails, present a retry without invented progress. Alternative: store a separate dashboard progress record. The saved profile already supplies the source of truth, so no schema or API change is needed.

### 4. Public search and profile summary reuse

Reuse `searchPublicProfiles`, `getPublicProfileSummary`, the existing filters/validation, `usePublicProfileSearch`, and reusable public card/grid and summary presentation. Parameterize links and surrounding layout so public and member destinations retain their own headers and back links. The dashboard requests the same initial Bride search and renders only the first three eligible results; no backfill from the demo, ranking, personalization or gender inference. View all profiles opens discovery with that category. Discover Matches supports the existing API's explicit category, age range, city, broad profession/education and page parameters; represent applied filters/page in URL search params, reset page when applying changed filters, preserve filters/page in the summary back destination. Validate navigation state against allowed local member routes. Keep public landing filters and URL behavior intact.

The current `profiles/search` and `profiles/:profileId/public` services enforce approved/published/public projection rules on the server. Use these even for signed-in pilot browsing; do not expand field or registered-user-only access. The current `PublicProfilesService` has no active-creator-account predicate; add `createdBy.status = ACTIVE` to shared eligibility for both search and public summary, keeping the response contract unchanged. Verify the suspended/deleted account case with disposable fixtures. Show an Approved label for moderation eligibility only. Use existing known development fixture portrait mapping with the AI sample disclosure; ordinary profiles use initials unless an authorized preview becomes available via a separate approved implementation. The current seed stores fictional approved profiles without real photo moderation because the photo data model is not available. This local browse milestone must not imply production compliance with the PRD requirement for an approved photo before public discovery. Keep that release prerequisite tracked for the photo/moderation milestone. Handle missing optional public fields without filler. Preserve original guest summary privacy and remove guest signup/login/action prompts from the signed-in summary presentation, as the member has already signed in. Do not furnish shortlist or interest actions. Alternative: add a separate authenticated search backend now. The existing public contract supports the approved browse experience without expanding privacy or pilot permissions.

### 5. State handling and verification

Keep profile and preview requests independent so a preview failure does not disable navigation or draft guidance. Abort stale requests on filter changes/unmount; provide clear loading, empty, not-found and retryable error states with the shared feedback semantics. The search page supports direct load, filter/summary/back, refresh, and mobile navigation. Handle session expiry or sign-out without leaving private draft content rendered. Verify with existing routes, API contract and disposable fictional accounts. Use the approved screenshot for layout comparison and computed token/style checks, including desktop and narrow screen alignment.

## Risks / Trade-offs

- The approved mockup shows a 50% private draft; actual accounts will differ → derive all identity, completion, status and list data from the API.
- A signed-in browse UI may be mistaken for the richer future registered-member search → label the scope as public summaries, enforce the existing public projection and keep all interaction actions deferred.
- Navigation previously promised Coming soon placeholders in the active password-pilot spec → align that one scenario and the approved decision log during implementation, and preserve pilot auth and privacy rules.
- Sharing member layout may break the existing profile form, sign-out, demo route or guest return links → verify the full existing register/login/dashboard/profile save/sign-out journey and separate public and demo paths.
- Image overlays, dense cards and the progress row can affect legibility → consume shared tokens, check contrast and use wrapping/stacking at narrow widths.

## Migration Plan

Implement the shared member shell, progress card and public discovery routes incrementally, then update the pilot navigation scenario and product documentation with the approved scope. No persisted data or API migration is required. Frontend changes can be reverted independently while retaining the saved private profiles and existing public search service. Update implementation status with actual verification and limitations before archiving.
