# Proposal

## Why

Members can browse approved profiles but cannot use saved partner preferences to discover relevant matches. The next [MVP milestone](../../../docs/DECISION_LOG.md#2026-12-13--recommendation-behaviour-v10-approved) gives members control over recommendations and enough information to judge a score.

## What Changes

- Place Partner Preferences directly below My Profile on desktop and mobile. Connect My Profile and the dashboard to one private editor.
- Between Profile completion and Explore approved profiles, replace the initial Set preferences prompt with Recommended matches and Edit preferences after saving.
- Preserve deliberate search. Apply [discovery eligibility](../../../docs/09-discovery/Discovery_and_Matching_Decisions_v1.1.md) and [approved ranking, explanations, refresh and view suppression](../../../docs/09-discovery/Recommendation_Behaviour_Specification_v1.0.md) to personalized results.
- Apply Required criteria in both directions. Recommendations require active, approved and published profiles and saved partner preferences for both members. Suppress views for 30 days and currently shortlisted or pending/accepted-interest profiles. Delete view history after its suppression need ends.
- Save preferences independently of profile review. Add missing approved profile facts and structured preference fields for the remaining approved scoring categories after mapping them to the profile specification and privacy matrix. Preserve all nine approved weights.

## Capabilities

### New Capabilities

- `member-recommendations`: private preference settings, candidate eligibility, ranking, explanation, freshness and history.

### Modified Capabilities

- `member-dashboard-discovery`: add member navigation and personalized dashboard states alongside public browsing.
- `member-profile-editing`: connect existing preference controls to the shared editor and preserve private height settings.

## Impact

React/Vite member routes, NestJS matching and profile access, Prisma/PostgreSQL persistence, scheduled work and the /api/v1 OpenAPI contract change together. Existing public search, contact consent and moderation policy remain independent. No external matching service is required.
