# public-branding Specification

## Purpose

Give visitors, members and staff a consistent name for the service across screens and account communications.

## Requirements

### Requirement: Public brand across journeys
The application SHALL use Wivaah for every product name in authored interface text, accessible names, browser metadata and verification messages. It SHALL preserve user-entered content and the existing taglines.

#### Scenario: First visit and navigation
- **WHEN** a visitor loads the home page and navigates through registration to the member dashboard
- **THEN** the initial HTML title and description, header, footer, accessible home links and branded greetings use Wivaah
- **AND** the full wordmark fits at 320 CSS pixels without clipping or overlapping controls

#### Scenario: Account connection failure
- **WHEN** the authentication API is unreachable
- **THEN** any branded connection error identifies Wivaah

#### Scenario: Review and preview
- **WHEN** a member reviews a submission, an administrator opens review or a developer opens the profile demo
- **THEN** each branded surface uses Wivaah and displays saved names verbatim

#### Scenario: Member content and existing session
- **WHEN** a signed-in member with a saved display name containing “Wivah” returns after rollout
- **THEN** the session continues and the original name appears exactly as saved alongside Wivaah branding

#### Scenario: Verification delivery
- **WHEN** a new verification message is prepared for delivery
- **THEN** its subject and every provided body format identify Wivaah and preserve the code, expiry and unsolicited-request guidance
- **AND** the configured sender display name is Wivaah with the existing sender address

#### Scenario: Suppressed verification
- **WHEN** a request is suppressed
- **THEN** the requester receives the same neutral response as for an eligible request and no email is sent

#### Scenario: Local verification
- **WHEN** the fixed-code development mode handles an eligible request
- **THEN** the existing development sign-in flow works without sending email
