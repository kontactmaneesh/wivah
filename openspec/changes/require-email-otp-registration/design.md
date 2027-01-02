# Design

## Context

Decision baseline v1.0 · 2026-12-31 · Phases 3–5 proposed for review

The verified Resend domain and Phase 2 live local test demonstrated email receipt and a persistent session. Negative tests used mocked delivery. The database recorded acceptance without a delivery webhook. No production capacity, plan entitlement or account distribution is inferred from those tests.

[AuthService](../../../apps/api/src/auth/auth.service.ts) currently activates a member on registration verification and treats other eligible purposes as sign-in. [MemberAccessPage](../../../apps/web/src/features/auth/MemberAccessPage.tsx) selects OTP if the password pilot disappears. The [password service](../../../apps/api/src/auth/password-auth.service.ts) already hashes credentials and creates private drafts but is local-only. The [schema](../../../apps/api/prisma/schema.prisma) has nullable credentials, session methods and purpose-bound challenges. [Delivery](../../../apps/api/src/email/email-delivery.service.ts) depends on an in-process timer. These differences explain why a successful Phase 2 test cannot be promoted unchanged.

## Goals / Non-Goals

**Goals.** Make verified registration mandatory at the API, keep returning login predictable, protect account continuity and deliver within code lifetime after idle periods and transient failures.

**Non-goals.** SMS, new admin auth, changing disclosure rules, deleting or merging accounts, infrastructure upgrades, separate workers as services, Redis and Kafka. Preserve all existing technical identifiers, cookies, repository and package names.

## Decisions

### 1. Phase 3 API and state transitions

Retain the NestJS modules, React/Vite routes and /api/v1 prefix. Make the hosted UI explicit. A missing pilot endpoint or failed configuration cannot select an alternative authentication method. Preserve the existing code entry, change-address, resend, form validation and accessible error patterns. Clear sensitive form state on completion or context changes. Communicate expiry, resend availability, verification and failure with keyboard and screen-reader support.

Proposed contract under /api/v1/auth, subject to contract review:

| Operation | Authorization and outcome |
| --- | --- |
| POST otp/request and otp/resend | Normalize and validate email, allowlist purpose, throttle and return neutral 202. Derive account context server-side. |
| POST otp/verify | Verify under a database lock. Consume the challenge and issue a restricted proof only. Reject arbitrary enum values and old login purposes. |
| POST register | Require signup proof. Validate password and profile basics, recheck unique contacts and create verified member, role, private draft and session atomically. Reject any pilot or legacy route that bypasses proof in hosted environments. |
| POST login | Verify normalized email and password for eligible members. Restrict mobile lookup to existing legacy accounts. Return generic failures. |
| POST password/reset or password/enroll | Require the corresponding proof and recheck current eligibility. Replace an existing hash only for reset. Enrollment requires an eligible verified credential-less member. Require normal sign-in afterward. |
| POST email/confirm | Require an authenticated member, recent credential check, CSRF and account-bound proof for a unique new or previously unverified email. Never merge identities. |
| Existing session, CSRF and logout endpoints | Preserve cookie names, refresh, logout and revocation contracts. |

Use an explicit purpose allowlist per action. Bind challenges and proofs to a browser flow, purpose, normalized email, expiry and, where relevant, user ID and credential/contact version. Avoid free-form redirect targets. Use server-issued opaque high-entropy proofs in a scoped HttpOnly, SameSite=Lax, hosted Secure cookie with a verifier digest in PostgreSQL. Require exact browser origin and CSRF protection for writes using ambient cookies, including proof completion. Protect login against cross-origin session injection. Do not put proofs in URLs or browser storage.

Keep six digits including leading zeros, five-minute server expiry and current keyed verifier. Only successful replacement issuance invalidates a prior code. Serialize verification and replacement, use conditional consume and unique constraints, and commit failed attempt increments even on generic rejection. Signup, reset and enrollment proofs are single-use and expire ten minutes after issuance. Authenticated contact addition uses a fresh email OTP, account-bound proof, recent credential check and CSRF. Resending does not reset cross-challenge verification budgets of ten failures per normalized email or fifty per client IP in a rolling fifteen minutes. Make both budgets configurable and use shared PostgreSQL state. Hash passwords outside long locks and recheck proof and expiry inside completion transactions. A failed transaction cannot leave a partial session or profile. Verification of an existing address cannot change an existing password through signup.

### 2. Phase 3 password policy, recovery and compatibility

**Approved MVP exception.** The owner chose 10–128 NFC-normalized Unicode code points with no mandatory character classes. Registration OTP is a one-time ownership check. Returning login uses one factor, so the minimum is five characters below the [NIST 15-character single-factor guideline](https://pages.nist.gov/800-63-4/sp800-63b.html). Record the residual guessing risk, common-password screening, Argon2id, throttling and a policy review before wider rollout. These controls do not make ten equivalent to fifteen. Permit spaces and password managers. Apply the new rule on creation, enrollment, change and reset. Verify older hashes with their historical normalization and length rules. Prompt for upgrade without forcing lockout.

Extract shared logic from the pilot, retaining dummy hash verification and database-backed password budgets. Add a regular member password session method with explicit member eligibility across all methods. Keep password pilot route restrictions, admin isolation, active status, opaque wivah_session, wivah_csrf, 30-minute idle and seven-day absolute expiry. Retain eligible sessions; never reinterpret pilot sessions as unrestricted hosted sessions. Test production member guards on dashboard, profile and private APIs.

Use the existing OTP outbox for forgot password. Match only active eligible members with verified current email. Use uniform public responses and comparable timing for unknown, disabled, unverified and eligible recipients. Reset in one transaction, invalidate outstanding proofs and challenges, revoke all sessions and queue a security notice. Send the member to normal login. Recovery can never issue a session. [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

| Existing cohort | Continuity path |
| --- | --- |
| Email with hash | Current email/password works. A successful login alone never marks an email verified. Offer signed-in verification before recovery. |
| Verified OTP-only | Dedicated enrollment code for the original account, then set password and sign in. Keep legitimate sessions usable through cutover. |
| Legacy mobile and hash | Preserve prior mobile/password access for that cohort. Add a unique email after credential recheck and ownership proof. Never issue SMS. |
| Unverified, missing credentials or lost mobile access | Preserve valid sessions and provide a neutral support route. Require an approved ownership procedure before assisted changes. Never recover through an unverified contact. |
| Pending verification, conflicts, suspended or privileged accounts | Preserve status and ownership. Require explicit reconciliation for pending records. Block auto-activation, automatic merges and member access to admin roles. |

Check the actual legacy cohorts before disabling any route. Where an unverified address is later proven by its owner, prevent access to private data created by another person solely through that proof. Preserve existing verification flags unless a valid action changes them. Do not change interest consent, profile projections or existing bilateral visibility. Review any future disclosure-policy change separately against the [interest rules](../../specs/member-interests/spec.md).

### 3. Phase 4 abuse protection and runtime isolation

Keep five guesses per challenge, 60-second send cooldown, five sends/address/hour and twenty/IP/hour. Proposed additional budget is ten failed verifications/address and fifty/IP per rolling fifteen minutes, shared across purposes and resends. Reuse PostgreSQL counters, keyed identifiers and ordered transaction locks in the existing password limiter. Apply across instances and validate the real Cloudflare/Vercel proxy path before trusting client IP. Check both signup completion and login windows. Maintain neutral send responses, generic verification failures and Retry-After for public throttles without creating a contact lookup. Test shared networks and concurrent requests.

Validate configuration at bootstrap in Preview and Production. Reject test OTP, local pilots, mocks, missing secrets and unsafe origins. Separate preview, staging, local and production credentials, databases, recipients, signing secrets and encryption key versions. Preview email sends require an explicit recipient allowlist. Only public configuration reaches Vite. Preserve OTP_HMAC_SECRET, EMAIL_OUTBOX_ENCRYPTION_KEYS, EMAIL_OUTBOX_CURRENT_KEY_VERSION, RESEND_API_KEY, RESEND_FROM_EMAIL and RESEND_WEBHOOK_SECRET. Use dedicated production throttle and scheduler secrets. Keep prior encryption keys until queued work drains. Plan key rotation, proof expiry and redaction with no OTP, address, payload, reset proof, cookie, authorization header or DSN in telemetry.

### 4. Phase 4 scheduling and delivery evidence

Use one transactional PostgreSQL outbox. Reuse the NestJS Resend adapter, encrypted payload, atomic claim and stable per-delivery idempotency key. Dispatch immediately after commit using bounded [Vercel background work](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package). If interrupted, the durable row remains eligible for recovery. Keep the two-second timer local only. Separate security notices from challenge-bound sends with a nullable challenge relation and constrained message kind, dedupe identifier and explicit validity deadline. No fabricated challenge for a notification.

| Option | Cost and reliability | Recommendation |
| --- | --- | --- |
| Vercel Schedules / Cron | Current Schedules public beta lists up to 5,000 Hobby runs per month; one-minute operation would need 43,200 runs/month. Legacy Hobby Cron is once per day; Pro and Enterprise support one-minute cadence. Failed invocations do not automatically retry. Actual project entitlement is unknown. | Do not configure until the owner confirms plan and current Schedules limits. Hobby does not support the required minute cadence through legacy Cron and the Schedules run cap is not sufficient for a minute sweep. |
| Cloudflare Workers Free Cron Trigger | Cron syntax supports a one-minute schedule. A one-minute trigger is 1,440 runs/day; Free Workers currently allows 100,000 requests/day, five Cron Triggers per account and 10 ms CPU per invocation. Account eligibility and remaining shared quota are unknown. | Owner approved this candidate subject to free-tier eligibility. The local Worker implementation only sends one authenticated HTTPS request and holds no member data, database credentials or Resend key. No Worker or trigger is deployed before eligibility and separate staging checks. |
| Timer, traffic-only retry or daily sweep | No additional scheduled capacity, but an idle failure can outlive a five-minute code. | Reject as sole retry mechanism. |

[Vercel Schedules limits](https://vercel.com/changelog/vercel-schedules-is-now-in-public-beta) · [Vercel Cron plan cadence](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs) · [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) · [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

Use one authenticated, non-cacheable internal NestJS sweep route with bounded batches and database claims. The API also exposes aggregate delivery counts, complaint count, due queue age and a PostgreSQL-persisted last-started/last-completed heartbeat. This lets an approved scheduler or monitoring check detect stalled sweeps without recipient data. Allow one scheduler per environment. Measure Vercel invocations, DB queries and Resend limits against actual allowances. If no eligible schedule fits existing plans, block launch and report the dependency. No plan upgrade. Preview exercises the handler with controlled invocations when automatic schedules are unavailable. Hosted heartbeat alerts still need an owner and a configured monitoring path.

The prepared Cron caller is `infra/cloudflare/email-outbox-sweeper`. Its Wrangler configuration targets `https://api.wivaah.com`, runs once per minute and has no public Worker route. The Worker requires `EMAIL_OUTBOX_SWEEP_SECRET` as an encrypted binding and rejects unexpected API origins. The same random secret must exist in the Vercel API Production environment. Keep both values out of source, Wrangler vars, commands saved in shell history and logs. The source README contains the manual configuration checklist; account eligibility and production values must be confirmed by the owner.

Keep the 60-second lease and five total attempts. Retry transient failures with bounded exponential backoff and jitter, respecting Retry-After, message lifetime and the next available sweep. Retry within an invocation only when time permits. Recheck challenge status before every attempt. Reconcile stale sends using the same key and payload within [Resend's 24-hour window](https://resend.com/docs/dashboard/emails/idempotency-keys). Stop on permanent failures, expired or replaced challenges and exhausted attempts. Preserve UNKNOWN when acceptance is uncertain. Never automatically mint another OTP on failure.

Retain POST /api/v1/webhooks/resend, raw body, Svix headers, SDK signature and timestamp checks, unique event IDs, early-event reconciliation and transactional status changes. Verify deployed raw-body behavior. Acknowledge after durable recording, reject forged events and allow transient storage failures to retry. Distinguish acceptance from delivery. Keep complaint, bounce and suppression evidence even after delivery. Handle duplicates and ordering without status regression. Delivery never proves ownership. [Resend signatures](https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests)

## Risks / Trade-offs

- Shorter passwords → document the approved exception and test limits, blocklist and hashing performance.
- Stale clients or configuration fallback → server-side proof gates and a recovery-capable compatibility release before cutover.
- Provider outage or scheduler delay → queue-age and heartbeat alerts, bounded retry and manual recovery using the same claim path.
- Proxy or pool saturation → verify trusted IP attribution, pool budgets, hash memory and release thresholds under load.
- Existing hosted admin access and unverified sharing → preserve role and privacy boundaries, keep pilot admin unavailable and require an approved moderation path before public submission.

## Migration Plan

1. **Expand.** Inventory account types in aggregate under authorization. Review additive Prisma changes to session methods, OTP purposes, proof records, rate limits, notices and due-job indexes. Preserve nullable legacy contacts and password hashes. Keep old IDs and verification evidence. Do not bulk-verify, reset passwords or delete accounts.
2. **Rehearse.** Use isolated populated fixtures and restore a backup into an independent target. Select a pooled runtime PostgreSQL URL and provider-compatible direct migration connection. Generate Prisma Client during build. Run reviewed Prisma migrate deploy once in a serialized release job. Keep production migrations out of preview, builds and request startup. [Prisma deployment](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production)
3. **Stage.** Configure separate Vercel projects for apps/web and apps/api, retaining workspace dependencies. Use Cloudflare DNS for wivaah.com and api.wivaah.com, preserve auth.wivaah.com sending records. Set VITE_API_BASE_URL=https://api.wivaah.com/api/v1 and WEB_ORIGIN=https://wivaah.com. Confirm TLS, native Argon2/Sharp builds, SPA refresh, exact credentialed CORS, secure host-only cookies, CSRF, no shared caching and webhook reachability. Verify existing photo and recommendation timers have a hosted execution plan before enabling those workloads.
4. **Release under separate authorization.** Deploy compatible readers first. Enable existing-member access and enrollment, then recovery, then mandatory signup. No flags may reopen unverified signup. Track send latency, delivery, bounce, lockouts, verification failures, session failures, oldest due row, unknown sends, missed sweeps, DB waits and function errors. Proposed alerts: two missed sweeps or due work over sixty seconds. Load-test bounded pools near PostgreSQL and adjust using measured headroom.
5. **Roll back.** Pause affected writes, preserve existing login, sessions and durable jobs, then revert to a tested compatible API and frontend pair. Verify access for old, newly created and reset accounts. Keep expanded schema and key versions, reconcile in-flight sends and use forward fixes. A Vercel rollback cannot undo database writes. Require a separate authorized restore decision for data loss. Defer destructive schema cleanup to another review.

## Open Questions

Before release confirm current Vercel plan eligibility, scheduler choice and free quotas, PostgreSQL provider/region and capacity, operational ownership for lost-access cases, retention, RPO/RTO and alert routing. No spending authority is requested.
