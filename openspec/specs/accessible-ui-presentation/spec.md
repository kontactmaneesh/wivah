# Accessible UI Presentation Specification

## Purpose

Give Wivah users consistent, readable page content and accessible controls across public, account, member, and development preview journeys.

## Requirements

### Requirement: Consistent readable typography

The interface SHALL use Playfair Display for display headings and Inter for interface text when available, with readable fallbacks. Body and input text SHALL be at least 16 CSS px, labels and buttons at least 14 px, and secondary information at least 12 px at the default text size. Layout changes SHALL NOT shrink text below these limits. Body text SHALL have at least 1.5 line height.

#### Scenario: Moving between public and member pages
- **WHEN** a user visits the landing page, public summary, password signup/login, dashboard, Discover Matches, profile editor, or demo pages
- **THEN** equivalent text roles use the same size, weight, and color hierarchy, and all visible explanatory text meets its size floor

#### Scenario: Remote fonts fail
- **WHEN** the requested web fonts cannot load
- **THEN** fallback fonts keep content and controls readable without clipping or blocking interaction

### Requirement: Readable colors in every state

Normal text SHALL meet 4.5:1 contrast and WCAG large text SHALL meet 3:1 against its actual background. Essential control boundaries and state indicators SHALL meet relevant 3:1 non-text contrast requirements. Selected, error, and success states SHALL convey meaning beyond color alone. Inactive controls and decorative elements follow WCAG exceptions.

#### Scenario: A profile section is selected
- **WHEN** a user selects a section or reads a primary action on a burgundy background
- **THEN** its text remains readable with the required contrast and its selected or action state is identifiable

#### Scenario: Supporting information is displayed
- **WHEN** a page shows location, field help, privacy notices, badges, or results counts
- **THEN** informational text meets contrast requirements, including text on tinted surfaces and image overlays

### Requirement: Content resizes and reflows

Pages SHALL support 320 CSS px viewport width and text resizing up to 200% without loss of information or functionality. Text-spacing overrides of line height 1.5, paragraph spacing 2em, letter spacing 0.12em, and word spacing 0.16em SHALL NOT hide content or controls. Ordinary page content SHALL NOT require horizontal scrolling.

#### Scenario: Narrow screen or enlarged text
- **WHEN** a user opens a page at 320 px or increases text size to 200%
- **THEN** navigation, forms, cards, and dialog content wrap or stack with every action reachable

#### Scenario: User overrides spacing
- **WHEN** the user applies the specified text-spacing settings
- **THEN** labels, notices, and actions remain readable without overlap or clipping

### Requirement: Keyboard accessible controls and dialogs

Actions SHALL use semantic buttons or links, have accessible names, and support keyboard operation. Focus SHALL remain visible and not be entirely obscured by sticky content. Dialogs SHALL have an accessible name, support Escape and keyboard dismissal, keep focus inside while open, and restore focus to their trigger on close. Primary controls SHALL target 44 px height; targets SHALL meet WCAG 2.2 AA minimum size or spacing exceptions.

#### Scenario: Keyboard navigation and profile dialog
- **WHEN** a user tabs through navigation, opens View profile, and dismisses the dialog with Escape
- **THEN** focus is visible, dialog controls are reachable, background actions are excluded while open, and focus returns to View profile

### Requirement: Accessible structure and feedback

Each page SHALL provide a descriptive primary heading, logical subordinate headings, and meaningful landmarks. Form controls SHALL have programmatic labels; help and field errors SHALL be associated with the affected fields. Loading, save-in-progress, save success, and failure feedback SHALL be perceivable by sighted users and available to assistive technology without relying only on color. Busy and disabled controls SHALL expose their state.

#### Scenario: Invalid entry or failed save
- **WHEN** a user submits invalid data or saving fails
- **THEN** the error is announced, its relevant field is identifiable, entered values remain available, and the retry action is reachable

#### Scenario: Successful save or loading state
- **WHEN** profile data loads or a draft saves successfully
- **THEN** status feedback is perceivable without moving focus unexpectedly

#### Scenario: Looking For save is in progress
- **WHEN** a member confirms or changes Looking For and the save request is pending
- **THEN** the save action and a visible status communicate that the choice is being saved, assistive technology receives a polite status announcement, and focus does not move unexpectedly

### Requirement: Presentation preserves access and privacy

Shared presentation SHALL preserve existing authorization, private draft boundaries and sample-photo labels. Where Coming soon states are shown, they SHALL remain readable and inactive. Styling SHALL NOT expose private member fields in guest views or enable deferred actions. Reduced-motion preferences SHALL be honored for nonessential interface animation.

#### Scenario: A guest opens a private page
- **WHEN** a signed-out visitor opens the dashboard, Discover Matches or member profile editor
- **THEN** the existing access check still applies and the sign-in destination or prompt is readable and keyboard accessible

#### Scenario: Demo content and deferred actions
- **WHEN** a user reads sample profiles or unavailable navigation
- **THEN** sample labels and any displayed Coming soon text remain readable, and unavailable actions remain unavailable

### Requirement: Member pages have consistent content alignment

The member dashboard, discovery and profile pages SHALL share the existing Wivah type roles, semantic palette, control sizes, content alignment and spacing. Main sections SHALL align to the same centered content boundaries within the member area and reflow consistently at narrow widths.

#### Scenario: Member navigates between pages
- **WHEN** the member visits Dashboard, Discover Matches and My Profile at the same desktop viewport
- **THEN** the header, sidebar, main content edges, headings, card titles and primary controls follow the same alignment and shared design roles

#### Scenario: Member uses a narrow viewport or enlarged text
- **WHEN** the member views the combined progress card, profile previews or search controls at a narrow viewport or with enlarged text
- **THEN** cards and controls stack or wrap without clipping, loss of content or horizontal page scrolling

### Requirement: Shared profile search actions remain usable across viewport sizes
The public landing-page and member discovery search panels SHALL present Search and Clear filters as clearly distinguished, keyboard-operable actions using the shared control styles. At wide widths, the actions SHALL sit beside one another and align with the filter controls; when space is insufficient, they SHALL wrap or stack without clipping or horizontal page scrolling. Both actions SHALL retain a target height of at least 44 CSS px.

#### Scenario: User operates search actions with a keyboard
- **WHEN** a user tabs to Search or Clear filters on either discovery page
- **THEN** the action has a visible focus indicator and an accessible name, and the disabled Clear filters state is exposed semantically when the current filters are already at their defaults or a search is in progress

#### Scenario: Search panel reflows on a narrow screen
- **WHEN** a user views either discovery page at 320 CSS px wide or with enlarged text
- **THEN** the filter controls and Search and Clear filters actions wrap or stack, remain fully visible and operable, and cause no horizontal page scrolling
