# Wivaah Recommendation Behaviour Specification v1.0

**Status:** Approved for MVP  
**Decision date:** 2026-12-13

## 1. Purpose

Define deterministic, explainable recommendation behaviour for Wivaah's Recommended Matches experience. Manual Discover search remains separate and is not suppressed by recommendation-view history.

## 2. Approved compatibility weights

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

## 3. Eligibility and mandatory preferences

- Only approved, published profiles eligible under the privacy and access rules can be recommended.
- The searching user chooses whether each supported preference is mandatory or flexible.
- A candidate failing any mandatory preference is excluded before scoring.
- Freshness and score adjustments cannot override eligibility or mandatory preferences.

## 4. Score and missing data

- Calculate a normalised weighted score on a 0–100 scale using applicable criteria.
- Missing data is unknown, not a mismatch.
- Omit criteria for which the candidate or searching user's required comparison data is unavailable from the denominator, then renormalise the remaining applicable weights.
- If no criteria can be compared, do not invent a score; show the candidate only if eligibility rules allow and omit the compatibility percentage with an appropriate explanation.
- Apply a freshness bonus of up to 3 points after the base score. Cap the final score at 100.
- Exact per-category score curves and freshness decay schedule are implementation details and must be tested; they cannot change the approved weights or missing-data principle.

## 5. Explanations

Show up to three strongest matching reasons. Each reason must be supported by known data and permitted by the viewer's access rights. Never reveal hidden fields, exact date of birth, contact details, or private profile data through explanations.

## 6. Refresh and cache

- Recalculate when the searching user's profile or partner preferences change.
- Run a scheduled nightly refresh.
- Cache recommendation results for 15 minutes.
- Invalidate affected cache entries after relevant profile or preference changes; privacy, suspension, publication, block, or access changes must not wait for cache expiry before being enforced.

## 7. Viewed profiles

Previously viewed profiles are suppressed from Recommended Matches for 30 days, consistent with the approved discovery decision. This suppression does not apply to manual search. A user may still reach a profile through a direct, authorised link if current visibility and access rules permit it.

## 8. User-facing score language

The percentage represents alignment with the user's stated preferences. It is not a probability, guarantee, or prediction of relationship or marriage success.

## 9. Acceptance criteria

1. A candidate failing a mandatory preference is never recommended.
2. Missing data does not automatically reduce a candidate's score as a mismatch.
3. Applicable weights are renormalised consistently when criteria are unavailable.
4. The freshness bonus never exceeds 3 points and final scores never exceed 100.
5. Explanations contain no inaccessible or private data.
6. Profile/preference changes trigger cache invalidation and recommendation recalculation.
7. Nightly refresh runs independently of on-demand recalculation.
8. A profile viewed within the last 30 days is suppressed from recommendations but remains eligible in manual search, subject to access rules.
9. The UI describes the score as preference alignment, not relationship success prediction.
