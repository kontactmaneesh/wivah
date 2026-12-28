# member-profile-photos Specification

## Purpose

Enable members to manage real photos privately and control guest access after manual review.

## Requirements

### Requirement: Owner uploads privately
My Profile SHALL provide a private preview before explicit submission, a five-photo limit including the primary, upload progress, cancellation and accessible recovery actions. The server SHALL enforce ownership, quota, JPEG/PNG/WebP content and 5 MB per image.

#### Scenario: Member submits
- **WHEN** a member confirms a preview with guest consent initially off
- **THEN** the UI explains eligible member access after approval, shows upload progress and checking, then announces Photo uploaded and Pending review when ready

#### Scenario: Upload fails
- **WHEN** an image is oversized, unsupported, interrupted, expired or fails processing
- **THEN** the owner sees the cause and a suitable choose another, retry or upload again action

#### Scenario: Last slot
- **WHEN** concurrent submissions compete for slot five
- **THEN** at most one succeeds and the other offers Manage photos

### Requirement: Private processing and cleanup
The service SHALL keep originals private, process validated images into metadata-free derivatives and separate processing from moderation.

#### Scenario: Processing fails repeatedly
- **WHEN** three processing attempts fail
- **THEN** the image is marked failed and excluded from moderation and discovery

#### Scenario: Abandoned upload
- **WHEN** an incomplete upload reaches 24 hours
- **THEN** it expires and daily retryable cleanup removes the temporary object safely even if already absent

### Requirement: Photo review
Only authorized admins SHALL decide ready pending images belonging to others, recording reviewer, time, decision and mandatory rejection reason.

#### Scenario: Rejection
- **WHEN** the reviewer selects Reject
- **THEN** a reason is required before confirmation and the owner sees that reason and Upload replacement after rejection

#### Scenario: Approval
- **WHEN** the reviewer approves an eligible image
- **THEN** the decision is recorded and delivery depends on revision and viewer permissions

### Requirement: Owner manages gallery
Owners SHALL be able to reorder, remove and replace photos, select one approved primary and manage guest consent per photo.

#### Scenario: Replacement pending
- **WHEN** a replacement awaits review or is rejected
- **THEN** the existing approved primary stays visible to permitted viewers until removed or replaced

#### Scenario: Access withdrawn
- **WHEN** the owner removes an image or disables guest preview
- **THEN** the server immediately denies new affected reads including shared links and previously issued URLs expire shortly
