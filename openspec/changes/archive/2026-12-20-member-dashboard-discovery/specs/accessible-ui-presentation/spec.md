# Spec Delta

## MODIFIED Requirements

### Requirement: Consistent readable typography

The interface SHALL use Playfair Display for display headings and Inter for interface text when available, with readable fallbacks. Body and input text SHALL be at least 16 CSS px, labels and buttons at least 14 px, and secondary information at least 12 px at the default text size. Layout changes SHALL NOT shrink text below these limits. Body text SHALL have at least 1.5 line height.

#### Scenario: Moving between public and member pages
- **WHEN** a user visits the landing page, public summary, password signup/login, dashboard, Discover Matches, profile editor, or demo pages
- **THEN** equivalent text roles use the same size, weight, and color hierarchy, and all visible explanatory text meets its size floor

#### Scenario: Remote fonts fail
- **WHEN** the requested web fonts cannot load
- **THEN** fallback fonts keep content and controls readable without clipping or blocking interaction

### Requirement: Presentation preserves access and privacy

Shared presentation SHALL preserve existing authorization, private draft boundaries and sample-photo labels. Where Coming soon states are shown, they SHALL remain readable and inactive. Styling SHALL NOT expose private member fields in guest views or enable deferred actions. Reduced-motion preferences SHALL be honored for nonessential interface animation.

#### Scenario: A guest opens a private page
- **WHEN** a signed-out visitor opens the dashboard, Discover Matches or member profile editor
- **THEN** the existing access check still applies and the sign-in destination or prompt is readable and keyboard accessible

#### Scenario: Demo content and deferred actions
- **WHEN** a user reads sample profiles or unavailable navigation
- **THEN** sample labels and any displayed Coming soon text remain readable, and unavailable actions remain unavailable

## ADDED Requirements

### Requirement: Member pages have consistent content alignment

The member dashboard, discovery and profile pages SHALL share the existing Wivah type roles, semantic palette, control sizes, content alignment and spacing. Main sections SHALL align to the same centered content boundaries within the member area and reflow consistently at narrow widths.

#### Scenario: Member navigates between pages
- **WHEN** the member visits Dashboard, Discover Matches and My Profile at the same desktop viewport
- **THEN** the header, sidebar, main content edges, headings, card titles and primary controls follow the same alignment and shared design roles

#### Scenario: Member uses a narrow viewport or enlarged text
- **WHEN** the member views the combined progress card, profile previews or search controls at a narrow viewport or with enlarged text
- **THEN** cards and controls stack or wrap without clipping, loss of content or horizontal page scrolling
