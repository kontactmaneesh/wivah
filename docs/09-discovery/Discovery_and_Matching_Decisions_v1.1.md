# Wivaah — Discovery and Matching Decisions

**Document version:** 1.2  
**Status:** Manual discovery, filters, location hierarchy, sorting and initial recommendation rules approved; calibration details remain configurable  
**Decision date:** 13 December 2026

## 1. Approved discovery experiences

Wivaah MVP supports both manual search and automatic recommended matches. Manual search gives users control over filters; recommendations use saved partner preferences. Both experiences return only eligible profiles and apply the same privacy and publication rules.

## 2. Manual search rules

- Multiple values may be selected within supported filters. Values within one category use OR semantics; different categories combine using AND semantics.
- Location selection follows Country → State → City, using stable reference-data identifiers.
- Sort options: Recommended, Recently Joined, Age: Low to High, Age: High to Low.
- Empty filters impose no restriction. Search is paginated and uses deterministic tie-breaking.

## 3. Partner preference modes

For each supported preference criterion, the profile owner chooses one of two modes:

- `MANDATORY`: a hard eligibility condition. A candidate who fails it is excluded from recommendations.
- `FLEXIBLE`: a soft preference that contributes to the compatibility score.

A populated preference is not automatically mandatory. The owner explicitly selects the mode. The UI should explain that overly restrictive mandatory criteria can reduce the number of recommendations.

## 4. Weighted compatibility score

The initial score is out of 100, using these approved weights:

| Criterion | Weight |
|---|---:|
| Age | 20 |
| Location | 15 |
| Religion and community | 15 |
| Education | 10 |
| Profession and career | 10 |
| Mother tongue | 10 |
| Lifestyle | 10 |
| Family preferences | 5 |
| Height | 5 |
| **Total** | **100** |

The score expresses alignment with the user's stated preferences only. It is not a measure or prediction of relationship quality, marriage success or personal worth. The UI may display the resulting percentage with a clear explanation.

Scoring must be deterministic and tested. Missing candidate data must not be treated as a positive match. The exact treatment/normalisation of missing values must be defined in implementation tests before release.

## 5. Freshness and incomplete profiles

- A small freshness bonus is approved to help recently approved/joined profiles gain modest visibility among otherwise eligible candidates.
- Freshness never overrides mandatory preferences or privacy/safety eligibility.
- The bonus magnitude is deliberately configurable; it is not yet assigned a fixed numeric value and should be calibrated with test data and monitoring.
- Incomplete but approved and published profiles may appear, but receive a lower confidence/quality treatment. Pending, rejected, suspended, archived or unpublished profiles are excluded.

## 6. Previously viewed profiles

A profile viewed by a user is suppressed from that same user's automatic recommendation feed for 30 days. This is not a block and does not prevent the user from finding the profile through deliberate manual search. View history must be access-controlled and must not reveal private viewer activity to profile owners unless a separate product decision permits it.

## 7. Eligibility, privacy and safety

All search and recommendation results must enforce:

- approved profile and published revision state;
- account/profile active state;
- visibility and section-level privacy;
- guardian/registered-user access rules where applicable;
- consent and any future block/report exclusions;
- photo moderation and per-photo visibility for images returned.

The backend returns privacy-filtered projections. Frontend hiding is not an authorization control.

## 8. Open implementation details

The following are intentionally not fixed by this approval and must be settled through implementation design/testing:

- exact numeric freshness bonus and decay window;
- precise scoring curves within each weighted criterion;
- treatment of missing values and score normalisation;
- recommendation refresh/caching strategy and invalidation;
- exact explanations shown alongside a score;
- whether future feedback signals (shortlists/interests) influence ranking.

No AI/ML matching, paid boosting or premium ranking is implied for the MVP.

## 9. Cross-document alignment

PRD, SDAD, DDD and ADD must remain aligned with this specification. Matching is a module within the NestJS modular monolith for the MVP, not a separate microservice.


## Approved MVP decision: Recommendation behaviour v1.0

**Status:** APPROVED

The Wivaah MVP recommendation engine uses the previously approved weighted compatibility categories and applies these operational rules:

- Calculate a normalised weighted score out of 100.
- Exclude a candidate if they fail any preference the searching user has explicitly marked as mandatory.
- Treat missing candidate data as unknown, not as a mismatch. Omit unavailable criteria from the score denominator and renormalise the remaining applicable weights.
- Apply a freshness bonus of up to 3 points after the base compatibility score; cap the final displayed score at 100.
- Show the top three matching reasons alongside the score. Reasons must be based only on known, matching data and must not reveal private fields.
- Recalculate recommendations when the user's profile or partner preferences change, and run a scheduled nightly refresh.
- Cache recommendation results for 15 minutes. Invalidate affected cached results when relevant profile or preference data changes.
- The score communicates alignment with stated preferences. It must not be described as a prediction of relationship or marriage success.

The previously approved category weights remain: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, and height 5 (total 100).

Implementation notes: the exact mathematical curve within each category, the freshness decay schedule, tie-breaking order, and cache invalidation key strategy are engineering details to be specified and tested during implementation. They must preserve the approved behaviours above. A missing value must never be silently converted into a negative match.
