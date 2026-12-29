## 1. Scope and contract

- [x] 1.1 Review consent wording, legacy opt-in and changed contact handling with the owner. Record approval in the decision log, PRD and privacy matrix.
- [x] 1.2 Define preview, consent, list metadata and private contact reads in OpenAPI and API documentation including denial and stale preview behavior.

## 2. Persistence and API

- [x] 2.1 Add reviewed Prisma consent migration and rollback instructions. Check existing interests start private.
- [x] 2.2 Implement own preview and atomic consent on send and accept, plus idempotent legacy agreement with session and CSRF checks.
- [x] 2.3 Implement participant-only contact reads and eligibility checks. Exclude values from logs, caches, summaries and list payloads.

## 3. Member experience

- [x] 3.1 Replace old privacy promises and preview exact saved values on send and accept. Support either or both fields without verification prompts or labels.
- [x] 3.2 Add View contact details, legacy agreement, waiting, stale preview, unavailable and retry states to Sent and Received. Clear details on navigation and logout.

## 4. Verification

- [x] 4.1 Exercise email only, mobile only and both login choices with both fields. Check both directions after acceptance using fictional members on desktop and mobile.
- [x] 4.2 Cover historical pending and accepted pairs, one-sided consent, current contact updates, unrelated accounts, nonparticipant/delegate access, expired sessions, lost visibility, decline, withdrawal and concurrent actions. Inspect responses for disclosure.
- [x] 4.3 Check API and web builds, keyboard access and privacy copy. Record results and limits in implementation status.
