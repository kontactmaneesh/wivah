# Design

## Context

The current confirmation promises privacy. User stores nullable email and mobileNumber separately from verification timestamps. The existing interest service handles eligibility and competing actions.

## Goals / Non-Goals

Enable reciprocal disclosure for eligible participants. Keep account editing, OTP, messaging and public profile projections outside this change.

## Decisions

- Use a private self preview with a server-issued opaque proof bound to the member, action, counterpart and current contact values. Include that proof in protected send and accept writes. Reject stale previews and request confirmation again.
- Persist ongoing consent per interest and participant with timestamp and policy version. Save consent and interest status atomically under existing transition guards. Consent covers the participant's current account contacts for that interest. Later account contact edits update what the counterpart sees automatically.
- For older pending requests allow sender consent from Sent and recipient consent on acceptance. For accepted pairs allow either missing agreement via POST /api/v1/interests/{id}/contact-consent using session and CSRF protection. Show waiting feedback until both agree.
- Return only availability and own consent state alongside list metadata. GET /api/v1/interests/{id}/contact-details checks session, direct participation, accepted status, both current consents and bilateral eligibility on every read in a consistent database snapshot. Select only the counterpart's populated fields. Use generic denial, private no-store responses and exclude values from logs. Clear displayed data on close, session loss or navigation.

## Risks / Trade-offs

Unverified identifiers can belong to someone else. Preview the actual values and describe reciprocal sharing explicitly. Previously viewed details can be copied.

## Migration Plan

Add an empty consent table with unique interest and participant key. Treat missing consent as private. Deploy guarded endpoints before enabling updated clients. For rollback disable disclosure and restore prior confirmation copy, retaining consent history.


## Open Questions

None for this change.
