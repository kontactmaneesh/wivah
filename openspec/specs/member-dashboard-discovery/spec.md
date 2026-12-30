# member-dashboard-discovery Specification

## Purpose

Give signed-in Wivah members a useful home page for continuing their own profile and browsing eligible approved public profile summaries.

## Requirements

### Requirement: Member navigation connects the three destinations

Signed-in members SHALL have consistent Dashboard, Discover Matches Shortlisted, Interests, My Profile and Partner Preferences navigation, with the current destination identified and account sign-out reachable. Deferred menu destinations SHALL be omitted from these member pages. The development demo SHALL remain isolated from signed-in account data.

#### Scenario: Navigating the member area
- **WHEN** the member follows any member navigation link or returns from a profile summary
- **THEN** the corresponding member page opens with the same navigation and account header, and the current destination is identifiable

#### Scenario: Session no longer valid
- **WHEN** a signed-out member opens a member page or the server session check fails with an authentication or authorization rejection while navigating, refreshing, searching or opening a summary
- **THEN** the member is directed to sign in, with no private profile information exposed

#### Scenario: Session service unavailable
- **WHEN** the server session check fails due to a network or service error
- **THEN** the member sees a retryable error without rendering private content or being treated as successfully authenticated

#### Scenario: Find the private editor
- **WHEN** a member uses desktop navigation or opens the mobile menu
- **THEN** Partner Preferences appears immediately below My Profile and opens the shared editor with the destination identified

### Requirement: Dashboard provides personalized entry and results
The dashboard SHALL place Set preferences between Profile completion and Explore approved profiles before setup. With active settings and an active approved published viewer profile it SHALL replace this prompt with Recommended matches and Edit preferences. Both actions SHALL open the same private editor. Public browsing SHALL retain its own filters, order and availability.

#### Scenario: First setup and return
- **WHEN** the member saves valid preferences from the dashboard
- **THEN** the dashboard returns focus to the refreshed recommendation section with authorized cards, Why this match, shortlist and profile actions and a way to view all recommendations

#### Scenario: No fresh matches
- **WHEN** all eligible profiles were recently viewed
- **THEN** the member sees links to Discover Matches and Shortlisted
- **AND** if no eligible profiles meet requirements the member can edit preferences without automatic relaxation or disclosure of another person's criteria

#### Scenario: Failed load
- **WHEN** the recommendation service fails
- **THEN** the member sees a retry action, can still browse public profiles and sees no sample or stale private results

#### Scenario: Mobile editor
- **WHEN** a member edits on a narrow screen using a keyboard
- **THEN** the full-screen editor provides reachable save and cancel controls, visible focus and announced errors and restores focus on return

#### Scenario: Looking For is unconfirmed
- **WHEN** a member has no saved Looking For choice
- **THEN** the Dashboard prompts them to choose Bride or Groom, and recommendation and preview searches wait for confirmation
- **AND** opening the shared editor preselects a labelled suggestion when available, otherwise neither category is selected

### Requirement: Dashboard shows accurate profile progress

The dashboard SHALL use the saved primary profile display name, completion count and status. It SHALL combine the required-field progress and missing-field guidance in one card with one primary profile action. Optional improvements SHALL be identified separately from required fields.

#### Scenario: Newly registered member with incomplete draft
- **WHEN** the member has saved display name, gender and date of birth but no marital status, country code or city
- **THEN** the card shows 50%, 3 of 6 required fields completed, private draft status, and the three missing fields
- **AND** Continue My Profile opens the member's own draft

#### Scenario: Optional details and conditional requirements
- **WHEN** a member leaves education, career or About Me blank, or chooses a gender or marital status requiring explanation
- **THEN** optional omissions do not lower required-field completion, and missing conditional explanations prevent the associated required field from counting as complete

#### Scenario: Saved profile becomes complete
- **WHEN** the member saves all six required fields in an editable private draft and returns to the dashboard
- **THEN** it displays 100% and 6 of 6 required fields completed, preserves the actual private draft status, and offers Review & submit as its primary next action
- **AND** profile completion alone neither publishes nor submits the draft for approval

#### Scenario: No profile or unavailable profile data
- **WHEN** there is no saved primary profile, or the profile request fails
- **THEN** the former offers My Profile with an appropriate empty state and draft creation only where already permitted, and the latter shows a retryable error without invented progress

#### Scenario: The saved profile cannot be edited
- **WHEN** an authorized member's returned profile or revision is noneditable
- **THEN** the dashboard shows its actual status, including Pending review when applicable, and a View My Profile action without offering an unavailable edit or review action
- **AND** if the API returns no owner-readable revision, the dashboard marks progress as unavailable and uses a generic greeting instead of a fabricated name or zero-completion claim

#### Scenario: Member returns after submitting
- **WHEN** the member refreshes the dashboard or signs in again while the profile is pending review
- **THEN** Pending review and the saved profile identity are shown, with no claim that the profile is approved or discoverable

### Requirement: Dashboard previews eligible public profiles

The dashboard SHALL display up to three eligible results from the existing public search projection in an Explore approved profiles section. It SHALL label the section as public browsing and provide a View all profiles link to Discover Matches. Preview results SHALL use the saved Looking For category, or, if absent, a clear suggestion. The preview and default search SHALL wait for a category when neither exists.

#### Scenario: Both categories have results
- **WHEN** a member has saved Groom and both categories have eligible results
- **THEN** the preview shows up to three Groom summaries, labels them Groom and links View all profiles to Groom results

#### Scenario: Saved category has no results
- **WHEN** the saved category has zero results and the other category has results
- **THEN** the preview and default discovery search show an empty state for the saved category and keep that category selected

#### Scenario: No saved choice or suggestion
- **WHEN** a member without either opens Dashboard or fresh Discover Matches
- **THEN** both show “Select Bride or Groom” with neither category selected and issue no category search until selection
- **AND** a temporary search leaves Looking For unconfirmed and Clear filters returns to the prompt

#### Scenario: Open the preview
- **WHEN** a member loads the dashboard with Bride saved and eligible public Bride results
- **THEN** at most three results appear with permitted summary facts and View summary actions, the supporting text identifies the Bride category, and View all profiles opens Discover Matches with the same starting category

#### Scenario: No public profiles or failed preview
- **WHEN** the preview search returns no profiles or the request fails
- **THEN** the preview displays a meaningful empty or retryable error state, and the member can still navigate to My Profile and Discover Matches

### Requirement: Discover Matches supports deliberate public search

Discover Matches SHALL support Bride or Groom, age range, city, broad profession or education, and pagination. In the local pilot, a signed-in member SHALL see approved, published public profiles and approved profiles visible to registered users through an authorized member projection. New member searches SHALL use the same default as the dashboard preview. Eligible unconfirmed profiles SHALL remain searchable. Summary return SHALL preserve filters and page.

#### Scenario: Member changes search filters
- **WHEN** the member selects Groom or Bride, applies supported filters, or changes result page
- **THEN** only server-returned eligible results for those inputs are shown, with the correct pagination and appropriate loading or empty feedback

#### Scenario: Member views a public summary
- **WHEN** the member opens an eligible result and then returns to Discover Matches
- **THEN** the selected summary opens in the member journey and the previous filters and result page are retained on return

#### Scenario: Search or summary becomes unavailable
- **WHEN** an API request fails or the chosen profile is no longer eligible for this member's viewing
- **THEN** a safe error or not-found state is displayed, with navigation back or retry available as appropriate

#### Scenario: Newly approved local profile appears
- **WHEN** an admin approves a test member's pending revision for registered-user visibility
- **THEN** another signed-in local test member can find and open its permitted summary using the matching category and filters

#### Scenario: Temporary override
- **WHEN** a member with Groom saved searches for Bride
- **THEN** the page identifies the temporary override and preserves it through refresh, pagination and summary return
- **AND** Use saved choice restores Groom while retaining other filters

#### Scenario: Fresh entry
- **WHEN** that member signs in again or opens discovery from the sidebar
- **THEN** Groom appears in the filter, results, dashboard preview and View all destination even with zero results

### Requirement: Public browsing preserves privacy and pilot boundaries

The dashboard preview SHALL retain the authorized public projection. Discover Matches SHALL also include approved registered-user-only revisions for signed-in local test members. Both views SHALL enforce section privacy and photo visibility, label illustrative fixture portraits, and use safe fallback images. Guest search SHALL exclude registered-user-only profiles. Contact details and full birth date SHALL never appear in summaries.

#### Scenario: Restricted profiles or fields
- **WHEN** a candidate is private, unpublished, unapproved, associated with an inactive creator account, or has a restricted field
- **THEN** the member search and summary exclude the restricted profile or field as specified by the approved privacy rules, with no private information in the response or interface

#### Scenario: Member-only approval is not public
- **WHEN** a profile is approved with registered-user-only visibility
- **THEN** a signed-in local member can see its permitted summary, while guest search, guest summary URLs, and the dashboard's public preview do not return it

#### Scenario: Fixture and ordinary profiles
- **WHEN** approved public results include a known fictional development fixture and an ordinary profile without an eligible public preview photo
- **THEN** the fixture's illustrative portrait is visibly labeled AI sample image and the ordinary profile uses a neutral fallback

#### Scenario: Pilot member browses while their own draft is incomplete
- **WHEN** an eligible local test account opens the dashboard or Discover Matches
- **THEN** eligible browsing works while their draft remains private, and the account cannot self-publish, express interest, or disclose contacts through this journey

### Requirement: Members can clear discovery filters
The Discover Matches search form SHALL provide a Clear filters action that restores the member default, Any age, and blank city and profession-or-education values at page one. It SHALL be disabled when those defaults are already active or while a search is in progress.

#### Scenario: Member clears search filters
- **WHEN** the member activates Clear filters while any non-default filter is selected or entered
- **THEN** the form and results return to the member default, Any age, blank city, and blank profession-or-education values at the first result page

#### Scenario: Clear filters cannot change the current state
- **WHEN** the form already matches the defaults or a search is in progress
- **THEN** Clear filters is disabled and cannot alter the search state

### Requirement: Discovery respects photo visibility
Public discovery SHALL require an approved photo on the published revision independently of guest consent. All cards and summaries SHALL enforce viewer permissions and serve only approved derivatives through short-lived links.

#### Scenario: Guest and member see different photos
- **WHEN** only the second approved photo permits guest preview
- **THEN** guests see that photo and eligible signed-in members see the permitted primary and approved gallery on detail

#### Scenario: Viewer has no permitted image
- **WHEN** an otherwise eligible profile has approved photos but none visible to the viewer
- **THEN** the profile remains searchable with initials across results, summaries and shortlists

#### Scenario: Last approved image removed
- **WHEN** the published revision loses its last approved image
- **THEN** public discovery excludes it and profile submission remains available without photos
