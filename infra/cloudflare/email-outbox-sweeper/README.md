# Preview email outbox scheduler

This Worker is a Cron Trigger caller for the existing NestJS outbox sweep. It stores no Wivaah data and must not contain a database credential, Resend key, recipient or member payload. The checked-in configuration is Preview-only: it has no `workers.dev` route, no API origin, and no Cron Trigger. The Worker source rejects the production API hostname. Add a trigger only after Preview is configured and manually verified.

## Free-tier fit to verify

- Cloudflare Workers Free documents 100,000 requests/day, five Cron Triggers per account and 10 ms CPU per invocation. A once-per-minute trigger uses 1,440 scheduled invocations/day (1.44% of the documented request allowance) and one trigger slot. Check account usage and slots again immediately before deployment.
- Neon Free documents 100 projects, 10 branches/project, 100 CU-hours/project/month, 1 GB/project and 5 GB egress/project/month. Use a **new empty project** for Preview; never branch from or restore Production. Check the account has project capacity and the selected region/quotas in the Neon console.
- Vercel Hobby supports Preview deployments and encrypted Preview variables, but its terms restrict Hobby to personal/non-commercial use. The owner confirmed Wivaah is a commercial matrimonial platform, so Vercel Hobby Preview is not eligible and must not be used for this staging setup. A Vercel environment eligible for commercial use is required before hosted verification. No upgrade is authorized.
- Resend Free documents 3,000 transactional emails/month, 100/day and one webhook endpoint. A second, isolated staging webhook may not fit if the account's one endpoint is already used by Production. Do not edit or replace the Production webhook to make staging work.

## Staging topology

The original plan to use `wivah-api` Preview is blocked because this Vercel account is Hobby and Wivaah is commercial. Do not deploy or configure Wivaah on Hobby. Resume this topology only after the owner provides an eligible commercial-use Vercel environment and separately authorizes its use. The remaining isolation design is a separate empty Neon Free project, synthetic members, restricted Resend sending key, explicit recipient allowlist, a separate signed webhook endpoint if the Resend account has a free slot, and a Worker restricted to the exact API staging origin.

## Preview API environment variables

These are the required names for an eligible, owner-approved non-production Vercel environment. Do not add them to the current Hobby project. If a future eligible account uses a `Preview` environment, scope them to `feature/member-registration-and-authentication`; never add or replace Production values.

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Runtime URL for the new Neon Preview project (use its pooled hostname). |
| `WEB_ORIGIN` | Exact HTTPS origin of the matching Vercel web Preview deployment; no path or trailing slash. |
| `OTP_HMAC_SECRET` | Random secret, at least 32 bytes, unique to Preview. |
| `PASSWORD_AUTH_RATE_LIMIT_SECRET` | Random secret, at least 32 bytes, unique to Preview. |
| `RESEND_API_KEY` | Restricted sending key, restricted to `auth.wivaah.com`; never use a Production-only key. |
| `RESEND_FROM_EMAIL` | `Wivaah <verify@auth.wivaah.com>`. |
| `RESEND_WEBHOOK_SECRET` | Signing secret from the Preview webhook endpoint, kept only in encrypted Vercel settings. |
| `EMAIL_OUTBOX_ENCRYPTION_KEYS` | JSON version-to-base64 32-byte key ring generated exclusively for Preview. |
| `EMAIL_OUTBOX_CURRENT_KEY_VERSION` | Integer version present in the Preview key ring, initially `1`. |
| `EMAIL_OUTBOX_SWEEP_SECRET` | Random Preview-only bearer secret, at least 32 bytes; also set as the Cloudflare Worker encrypted secret. |
| `TRUST_PROXY_HOPS` | `1` or `2` only after the actual Vercel request path is measured and verified. Do not guess. |
| `RESEND_ALLOWED_RECIPIENTS` | Comma-separated controlled inboxes; required for Vercel Preview. Never use broad production recipient lists. |
| `VITE_API_BASE_URL` | On the matching web project Preview only: exact API Preview origin plus `/api/v1`. This is public configuration, not a secret. |

Vercel supplies `VERCEL=1` and `VERCEL_ENV=preview`; do not set these manually. Ensure `LOCAL_DEV_OTP_ENABLED`, `LOCAL_PASSWORD_AUTH_ENABLED`, `ADMIN_PILOT_ENABLED`, and `LOCAL_MOCK_MEMBER_ENABLED` are absent or `false`. The backend rejects hosted bypass flags. Vercel environment changes apply to new deployments, so a Preview redeploy is required after adding them; do not deploy until separately authorized.

## Setup sequence after the external-change approval

1. **Neon:** In Neon Console, create a new project named for Wivaah Preview in the Free plan. Do not import, branch, restore or copy Production. Create a Preview database role/credential. Keep the direct connection string private for the one-time migration and use Neon's pooled connection string as Vercel `DATABASE_URL`. Run `prisma migrate deploy` against only this new project. Verify the Neon project/branch name and database hostname before the command; stop if they do not match the Preview project. Seed only fictional test fixtures if the E2E run needs them.
2. **Vercel API:** Blocked on an eligible commercial-use Vercel environment and separate owner approval. Once available, add the variables above only to its non-production environment, scoped to the feature branch. Use encrypted input for all secrets. Never copy Production variables or Neon credentials. Add the recipient allowlist and record the exact staging API and web origins.
3. **Vercel web:** Set Preview-only `VITE_API_BASE_URL` to the API Preview URL plus `/api/v1`. Redeploy both Preview projects only after the owner authorizes deployment. Confirm health and CORS/session cookies against the matching web Preview URL.
4. **Resend:** Check the Resend plan and existing endpoint count first. If an endpoint slot is available, add a distinct webhook endpoint for the API Preview deployment URL and the needed delivery, bounce, failure, suppression and complaint events. Copy its signing secret directly into Vercel Preview `RESEND_WEBHOOK_SECRET`. Keep Production webhook configuration unchanged. If the account's endpoint allowance is full, stop: Phase 4 signed staging verification is blocked under the current free plan.
5. **Cloudflare Worker:** After confirming Workers Free usage and after Preview is live, from this directory run `npx wrangler login`, then `npx wrangler deploy --config wrangler.json`. This creates the Preview Worker but no Cron Trigger. In Workers & Pages, open `wivaah-email-outbox-sweeper-preview` > Settings > Variables and Secrets. Add plaintext `API_ORIGIN` as the exact API Preview origin and add `EMAIL_OUTBOX_SWEEP_SECRET` as an encrypted secret. Never put the secret in JSON, shell history, Git, screenshots or chat. Verify both names and the origin, and use the dashboard's scheduled-event test if available; the checked-in Worker intentionally has no public fetch endpoint.
6. **Enable the schedule last:** In the Worker's Triggers > Cron Triggers page, add `* * * * *` only after Preview API health, the secret-protected sweep, status heartbeat and no-production-target checks pass. Recheck the daily request allowance and existing trigger slots first. If Cloudflare requires a code deployment to apply the trigger, add it only to this Preview Worker and inspect the resulting deployment config before saving.

## Phase 4 verification evidence

- API and web Preview deployments have only Preview environment values; the Neon hostname is a newly created empty project, not a Production host.
- Missing/wrong sweep secret returns denial; a correct secret runs a bounded sweep. Status shows only aggregates and fresh heartbeat.
- A controlled allowlisted signup message is accepted, received, and then marked delivered by a valid signed Preview Resend event. Replay, invalid signature and late status events do not mutate accounts or regress delivery state.
- Mocked bounce, complaint and failure events remain covered by local integration tests. Retry tests retain the same idempotency key, respect expiry/backoff/Retry-After, stop at the attempt cap and do not mint replacement OTPs.
- A one-minute Cron run invokes only the API Preview origin. Production API is rejected by Worker validation. Record actual Vercel proxy-hop behavior, threshold/window recovery, queue heartbeat and alert evidence before closing Phase 4.

No Cloudflare, Vercel, Neon or Resend resources are created or changed by these source files. Worker deployment, environment edits, webhook creation and Cron activation each require explicit owner approval.

## Local Phase 4 checks

Independently pin the exact reviewed HTTPS branch origin in APPROVED_PREVIEW_ORIGIN and match API_ORIGIN to it. The caller fails closed without both. No target or schedule is configured here. Each scheduled callback starts the authenticated sweep and a separate authenticated GET of the aggregate status endpoint; the observer does not trust the sweep response. It checks for a missing completion for three minutes, due age of two minutes, invalid status, or an unreachable endpoint, and logs only a fixed reason code. This catches a stalled API while the Worker trigger is still running; it cannot detect the Cron Trigger itself stopping, and no external operator alert route is configured. Local observer behavior is covered by mocked Worker tests. Hosted alert routing and actual scheduler execution await approval and verification.
