# Wivaah — Discovery and Matching Decisions

**Document version:** 1.1  
**Status:** Manual filter selection, location hierarchy and sort options approved; ranking rules pending  
**Decision date:** 13 December 2026

## 1. Approved product decision

Wivaah MVP will support both:

1. **Manual search:** users choose filters and search eligible matrimonial profiles.
2. **Recommended matches:** Wivaah presents eligible profiles using the partner preferences saved in the user's profile.

These experiences complement each other. Users retain control through manual search while also receiving preference-based recommendations.

## 2. Mandatory eligibility and privacy constraints

Search and recommendation results must only include profiles eligible for discovery. At minimum, the backend must enforce:

- profile/revision approval and publication state;
- profile visibility and section-level privacy settings;
- viewer authentication and access permissions where required;
- account/profile suspension or archival state;
- photo visibility and moderation state for any returned image;
- blocking, exclusion or safety rules if/when those features are specified.

The API must return privacy-filtered projections. Hiding data in the React UI is not an authorization control.

## 3. Approved manual-search behaviour

### 3.1 Filter selection

- Catalogue/set-valued filters support multiple selections.
- Multiple selected values within the same filter use OR semantics.
- Different filter categories combine using AND semantics.
- Numeric ranges (such as age and height) use minimum/maximum values.
- Basic filters: age range, gender, country/state/city and marital status.
- Additional structured filters: religion, community, mother tongue, height, education, profession/employment status. Advanced filters may include income, lifestyle and family attributes where profile data and privacy permissions allow them.
- Empty filters impose no restriction. Search results remain subject to profile eligibility and privacy rules.

### 3.2 Location hierarchy

Location selection follows **Country → State → City**. State options are scoped to the selected country; city options are scoped to the selected state. Use stable reference-data identifiers in storage and API contracts rather than relying on display names.

### 3.3 Sorting

The MVP exposes four sort options: **Recommended**, **Recently Joined**, **Age: Low to High**, and **Age: High to Low**. Recommended is the default for the recommendation experience. The API must use deterministic tie-breaking so pagination remains stable. The ranking meaning and score behind Recommended remain a separate pending decision.

## 4. Not yet specified

The following remain open and must be decided before implementing discovery:

- exact manual-search filters and which are available to each user type;
- required, optional and multi-select filter behaviour;
- default search sort and user-selectable sorting;
- partner-preference matching rules and hard vs soft preferences;
- recommendation ranking/scoring and tie-breaking;
- recommendation refresh cadence and pagination;
- handling of incomplete profiles and missing preference values;
- blocked, rejected, already-contacted or previously-dismissed profiles;
- whether location distance/radius is supported;
- analytics and explanation of why a profile is recommended.

No AI/ML matching, paid boosting or premium ranking behaviour is implied by the approved decision.

## 5. Cross-document impact

PRD, SDAD, DDD and ADD must remain aligned as detailed decisions are approved. The database/API design should not prematurely encode a ranking algorithm before the matching rules are settled.
