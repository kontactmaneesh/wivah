# Spec Delta

## MODIFIED Requirements

### Requirement: Discover Matches supports deliberate public search

Discover Matches SHALL support Bride or Groom, age range, city, broad profession or education, and pagination. In the local pilot, a signed-in member SHALL see approved, published public profiles and approved profiles visible to registered users through an authorized member projection. Bride SHALL be the initial category. Members SHALL be able to open a permitted summary and return to their previous search filters and page.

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

### Requirement: Public browsing preserves privacy and pilot boundaries

The dashboard preview SHALL retain the authorized public projection. Discover Matches SHALL also include approved registered-user-only revisions for signed-in local test members. Both views SHALL enforce section privacy and photo visibility, label illustrative fixture portraits, and use safe fallback images. Guest search SHALL exclude registered-user-only profiles. Contact details and full birth date SHALL never appear in summaries.

#### Scenario: Restricted profiles or fields
- **WHEN** a candidate is private, unpublished, unapproved, associated with an inactive creator account, or has a restricted field
- **THEN** the member search and summary exclude the restricted profile or field as specified by the approved privacy rules, with no private information in the response or interface

#### Scenario: Member-only approval is not public
- **WHEN** a profile is approved with registered-user-only visibility
- **THEN** a signed-in local member can see its permitted summary, while guest search, guest summary URLs, and the dashboard's public preview do not return it

#### Scenario: Fixture and ordinary profiles
- **WHEN** approved results include a known fictional development fixture and an ordinary profile without an eligible preview photo
- **THEN** the fixture's illustrative portrait is visibly labeled AI sample image and the ordinary profile uses a neutral initials fallback

#### Scenario: Pilot member browses while their own draft is incomplete
- **WHEN** an eligible local test account opens the dashboard or Discover Matches
- **THEN** eligible browsing works while their draft remains private, and the account cannot self-publish, express interest, or disclose contacts through this journey
