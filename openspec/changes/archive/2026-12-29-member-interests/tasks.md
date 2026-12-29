## 1. Review

- [x] 1.1 Product owner approved owner-only interest actions, eligibility and privacy scenarios shown in the flow mockup, the 72-hour directional withdrawal cooling period, and a limit of three new interests per sender in any rolling 24-hour period.

## 2. Data and API

- [x] 2.1 Reviewed the additive profile-code backfill, raw SQL partial unique index for unordered active pairs, query indexes, and rollback that preserves history and codes. See the migration plan and decisions in design.md.
- [x] 2.2 Added the profile code and interest persistence migration, owner-authorized recipient preview, send/respond/list/count endpoints, server-side submission limits, privacy projections and OpenAPI paths. API build, Prisma validation, strict OpenSpec validation, OpenAPI YAML parsing and the focused shortlist PostgreSQL regression passed.

## 3. Member experience

- [x] 3.1 Integrated Wivah IDs on discovery cards and profile detail. Added recipient-authorized preview with caller-relative Send/Sent/Respond/Cooldown state and a confirmation dialog with recipient details, sender-visible projection, private-contact explanation, cancellation, and focus restoration. Discovery and shortlist both use the shared profile detail route.
- [x] 3.2 Added the Interests destination with Received and Sent tabs, pending count, accept/decline/withdraw actions, status and withdrawal deadline, unavailable profile fallback, loading/empty/error states, retry controls and private no-store API reads. Web production build, all 10 UI tests, strict OpenSpec validation and git diff check passed.

## 4. Verification and rollout

- [x] 4.1 Extended the PostgreSQL regression with migration application, concurrent duplicate sends and accept/withdraw races, decline and reverse retry rules, 72-hour cooldown, 3-per-24-hour limit, CSRF, account-scoped lists, contact omission, and visibility revocation.
- [x] 4.2 Desktop and mobile Chromium checks passed for two accounts, keyboard activation, Escape cancellation and focus return, dialog role/name in the accessibility tree, hidden-photo initials, contact privacy, empty state, reload persistence, accepted status, and shortlist independence. The user completed the manual VoiceOver or TalkBack announcement check.
- [x] 4.3 API/web builds, Prisma validation, OpenAPI YAML parsing, strict OpenSpec validation, focused PostgreSQL regression, desktop/mobile Playwright flow, 10 web UI tests, and git diff check passed. Updated docs/IMPLEMENTATION_STATUS.md with evidence and outstanding blocking, impersonation-report, phone-sharing, and production-admin-MFA decisions.


## 5. Withdrawal cooling period

- [x] 5.1 Persist withdrawal time from the PostgreSQL UTC clock and enforce the directional 72-hour rule under the shared pair lock. Document the conflict and UTC deadline in OpenAPI.
- [x] 5.2 Display the resend deadline with the viewer’s local time zone in Sent and profile detail, refresh at expiry and on return, and prioritize incoming responses. Desktop and mobile Playwright expiry-refresh flow passed.
- [x] 5.3 Verified the cooldown comparison one millisecond before, at and after expiry; PostgreSQL retry before and after expiry; original deadline preservation on duplicate withdrawal; a second session’s retry; recipient-initiated response during the sender’s wait; unrelated-pair sends; concurrent submissions and accept/withdraw races. Focused API regression and desktop/mobile profile-expiry Playwright flow passed.
