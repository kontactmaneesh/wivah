## MODIFIED Requirements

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

Discover Matches SHALL support Bride or Groom, age range, city, broad profession or education, and pagination. Pilot members SHALL see approved published public and authorized registered-user profiles through the member projection. New member searches SHALL use the same default as the dashboard preview. Eligible unconfirmed profiles SHALL remain searchable. Summary return SHALL preserve filters and page.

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

### Requirement: Members can clear discovery filters
The Discover Matches search form SHALL provide a Clear filters action that restores the member default, Any age, and blank city and profession-or-education values at page one. It SHALL be disabled when those defaults are already active or while a search is in progress.

#### Scenario: Member clears search filters
- **WHEN** the member activates Clear filters while any non-default filter is selected or entered
- **THEN** the form and results return to the member default, Any age, blank city, and blank profession-or-education values at the first result page

#### Scenario: Clear filters cannot change the current state
- **WHEN** the form already matches the defaults or a search is in progress
- **THEN** Clear filters is disabled and cannot alter the search state
