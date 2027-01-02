# Wivaah

Wivaah is a matrimonial profile and discovery platform. The MVP uses a React web app and a NestJS modular-monolith backend that exposes a REST API.

## Requirements

- Node.js 22 or later
- npm 10 or later
- Docker Desktop on macOS/Windows, or Docker Engine with the Compose plugin on Linux

## Install and run

From the repository root, install dependencies and start both the web app and
API together:

```sh
npm install
npm run dev
```

The local addresses and ports are:

| Service | Address | Port |
|---|---|---:|
| Wivaah web app (public landing page) | <http://127.0.0.1:5173> | `5173` |
| NestJS API | <http://127.0.0.1:3000/api/v1> | `3000` |
| API health check | <http://127.0.0.1:3000/api/v1/health> | `3000` |
| PostgreSQL (local Docker container) | `127.0.0.1` | `5432` |

To start only one service, run its command from the repository root:

- Web UI only: `npm run dev:web`
- API only: `npm run dev:api`

Open the public landing page at <http://127.0.0.1:5173>. Open the API health check at
<http://127.0.0.1:3000/api/v1/health>; a healthy response looks like
`{"data":{"status":"ok"},"meta":{}}`.

For the local member preview, open <http://127.0.0.1:5173/demo/dashboard> and
choose **My Profile**. The development-only Rahul Sharma sample lets you explore
all ten documented profile sections without OTP. Its fictional draft is saved
through a local API endpoint to PostgreSQL, so it remains available after a
browser refresh and appears in Prisma Studio as `LocalMockProfileDraft`. The
Rahul starter row is created the first time you open the page.
**Reset Rahul's sample** restores the starter values in that local table.

The API endpoint is enabled only when `NODE_ENV=development` and
`LOCAL_MOCK_MEMBER_ENABLED=true` are set in `apps/api/.env`. It also accepts
requests only from the configured web origin and loopback connections. These
settings are included in `.env.example`; restart the API after setting them.
The mock profile route is unavailable in production builds and is not a real
account or authentication method. The Photos section only previews filenames;
it does not upload files.

The guest profile search and public-summary page call
`http://127.0.0.1:3000/api/v1` by default. If the API uses a different address,
set `VITE_API_BASE_URL` in `apps/web/.env.local` to its `/api/v1` base URL and
set `WEB_ORIGIN` in `apps/api/.env` to the exact web origin. Restart the web
and API development processes after changing these values.

If the API reports `EADDRINUSE` on port `3000`, another API process is already
using that port. Leave that process running and use the health check URL above,
or stop the existing process before starting a new one.

## Local PostgreSQL and Prisma

The API uses PostgreSQL through Prisma. On macOS, install Docker Desktop and
open it before using the database. Wait until Docker Desktop has finished
starting. On Linux, make sure the Docker Engine service is running.

From the repository root, confirm Docker and Compose are available:

```sh
docker --version
docker compose version
```

If `docker` is not found, reopen the terminal after installing Docker. If the
command reports that it cannot connect to the Docker socket, start Docker
Desktop (or the Docker Engine service) and wait for it to finish starting.

If `apps/api/.env` does not exist yet, create it from the example:

```sh
cp apps/api/.env.example apps/api/.env
```

Keep `DATABASE_URL` pointed at the local development database. The database
definition is in `infrastructure/local/docker-compose.yml`. Start PostgreSQL
and check that it is running:

```sh
docker compose -f infrastructure/local/docker-compose.yml up -d
docker compose -f infrastructure/local/docker-compose.yml ps
```

Generate Prisma Client and apply the checked-in database migration:

```sh
npm run db:generate --workspace=@wivah/api
npm run db:migrate --workspace=@wivah/api
```

After the profile migration has been applied, load fictional, repeatable local
profiles for guest-search development:

```sh
npm run db:seed --workspace=@wivah/api
```

The seed command only accepts a local database host and refuses to run when
`NODE_ENV=production`. It upserts 18 fictional Bride and Groom profiles (nine
per category) using `example.test` addresses; it does not send email or add
photos to profile data. The web app maps the original six fixed demo profile
IDs and the twelve added fixture IDs to fictional, AI-generated illustrative
portraits in `apps/web/public/images/demo-profiles/`. The cards and summary
page label them as AI sample images; they are not member photos. The twelve
additional fixture profiles each have their own local portrait asset. The
eight-result page size leaves one profile on page two for each category.

### View local database tables in Prisma Studio

Make sure PostgreSQL is running and the migrations have been applied. From the
repository root, start Prisma Studio:

```sh
npm run db:studio --workspace=@wivah/api -- --port 5555 --browser none
```

Then open <http://localhost:5555> in a web browser. Docker Desktop's **Images**
or **Containers** screens show the PostgreSQL service/container, not its table
rows. Prisma Studio is the browser view for the database records.

#### Find an account and its profiles

1. Open the `User` model and filter `email` by the address you used at signup. For mobile signup, filter `mobileNumber` by its full stored value, including `+91`.
2. Check `status`, `emailVerifiedAt`, and whether `passwordHash` is `null`. A populated `emailVerifiedAt` and a `null` `passwordHash` mean the account has a verified email and no password set. Check only whether the hash is present.
3. Copy the user's `id`. Open `Profile` and filter `createdByUserId` by that ID to see its profiles.
4. To inspect saved fields, copy the profile's `id`, open `ProfileRevision`, and filter `profileId` by that ID.

In Prisma Studio, open `Profile` for profile approval/publication state,
`ProfileRevision` for the profile fields and current revision content,
`ProfileSectionVisibility` for section privacy overrides, and
`LocalMockProfileDraft` for the local Rahul mock editor's saved field map. The
mock table contains fictional development-preview data, not a member account.
The seeded demo
records use the `example.test` email domain in `User`. Press **Control+C** in
the terminal running Prisma Studio to stop the viewer; this does not stop
PostgreSQL or delete the records.

### Check a local account from the PostgreSQL terminal

```sh
docker exec -it wivah-postgres psql -U postgres -d wivah_dev
```

At the `wivah_dev=#` prompt, run this read-only query. Replace the example
address with the email you want to check:

```sql
SELECT id,
       email,
       status,
       "emailVerifiedAt" IS NOT NULL AS email_verified,
       "passwordHash" IS NOT NULL AS has_password
FROM users
WHERE lower(email) = 'test-member@example.test';
```

PostgreSQL shows `t` for true and `f` for false. Type `\q` to exit.

To stop PostgreSQL while keeping its data volume:

```sh
docker compose -f infrastructure/local/docker-compose.yml stop
```

Start it again later with the `up -d` command above. Do not commit `.env` files
or real credentials.

## Local password signup pilot

Sign up and sign in with one email address or India mobile number and a password.
Use fictional contacts and a password of 5–128 characters. Your private draft is saved in local PostgreSQL, and the
dashboard shows your display name. The account menu supports signing out on this
device or on all devices.

Apply the migration before enabling the pilot:

```sh
npm install
npm run db:generate --workspace=@wivah/api
npm exec --workspace=@wivah/api -- prisma migrate deploy
```

In `apps/api/.env`, set `NODE_ENV=development`, `LOCAL_PASSWORD_AUTH_ENABLED=true`,
and `PASSWORD_PILOT_RATE_LIMIT_SECRET` to a new random secret of at least 32 bytes.
Keep `DATABASE_URL` and `WEB_ORIGIN` on loopback. Run `npm run dev` and open
<http://127.0.0.1:5173/register>. The API applies the configurable limits listed
in `apps/api/.env.example`. Password signup sends no email or SMS.

Run `npm run test:password-pilot --workspace=@wivah/api` to verify the API against
a temporary database on the local PostgreSQL server. The suite removes that
database afterward.

To switch back to email OTP locally, set `LOCAL_PASSWORD_AUTH_ENABLED=false` and
restart the API. Keep the additive migration and stored records. Password pilot
accounts can sign in again after the pilot is re-enabled on the same database.

The 5-character minimum applies only to the local pilot. For production, the
recommendation is 15 when a password is the sole factor, or at least 8 when
sign-in also requires an independent second factor. [NIST password guidance](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwords)

## Resend email delivery configuration

**Authentication policy update (2026-12-31):** new members must verify email
with OTP before setting a password. Returning members use password login; the
local password pilot remains development-only. For local fixed-code testing, set
`LOCAL_DEV_OTP_ENABLED=true` with `NODE_ENV=development` and restart the API.
Request a fresh code after restarting, then enter `000000` when the signup screen
shows the development code. The API skips email delivery for local fixed-code
requests and restricts this mode to loopback and the configured web origin.
This fixed-code option is development-only and is never enabled in production.
Mobile remains optional and SMS is deferred. See `docs/IMPLEMENTATION_STATUS.md`
and `docs/07-authentication/Authentication_Session_Specification_v1.1.md`.

Email sending and webhook handling use server-side Resend configuration in
`apps/api/.env`:

- `RESEND_API_KEY`: API key created in Resend.
- `RESEND_FROM_EMAIL`: sender address on a domain verified with Resend.
- `RESEND_WEBHOOK_SECRET`: signing secret for the Resend webhook endpoint.
- `OTP_HMAC_SECRET`: random secret of at least 32 bytes for OTP verifiers.
- `EMAIL_OUTBOX_ENCRYPTION_KEYS`: JSON map of key versions to base64-encoded 32-byte keys.
- `EMAIL_OUTBOX_CURRENT_KEY_VERSION`: key version used for new outbox payloads.
- `OTP_TTL_SECONDS`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_VERIFICATION_ATTEMPTS`,
  `OTP_MAX_SENDS_PER_EMAIL_PER_HOUR`, and `OTP_MAX_SENDS_PER_IP_PER_HOUR`:
  configurable OTP policy; defaults are `300`, `60`, `5`, `5`, and `20`.

Generate the OTP HMAC secret and an outbox encryption key with
`openssl rand -hex 32` and `openssl rand -base64 32`, respectively. Put the
base64 key in the JSON key map, for example with version `1`. Retain old map
entries while encrypted outbox records may still use those versions.

Configure a Resend webhook to send email delivery events to
`https://<your-api-host>/api/v1/webhooks/resend`. For local development, the
API must be reachable by Resend through a secure development tunnel before
webhooks can be delivered. The API can start without these values, but OTP
requests require the HMAC and outbox encryption keys, and queued email will not
be delivered until the Resend API key and sender are configured. Webhook
processing requires its signing secret. Keep these values out of source control
and out of the web app environment.

## Workspace layout

- `apps/web`: React, TypeScript and Vite frontend.
- `apps/api`: NestJS backend and REST API.
- `packages/shared`: small cross-app TypeScript contracts. Do not put Prisma models here.
- `docs`: product and engineering specifications.

For the current implementation progress and next steps, see
[`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md).

## Plan changes with OpenSpec

OpenSpec is set up for Codex in `.agents/skills/`. From the repository root, use
the pinned CLI with Node.js 22.20.0 or later:

```sh
npx --yes --package=@fission-ai/openspec@2.4.1 openspec list
npx --yes --package=@fission-ai/openspec@2.4.1 openspec validate interim-password-auth --strict
```

Check a change's tracked tasks and validate its OpenSpec artifacts before
archiving it (set `change_name` to the active change you are working on):

```sh
change_name="your-change-name"
npx --yes --package=@fission-ai/openspec@2.4.1 openspec status --change "$change_name" --json
npx --yes --package=@fission-ai/openspec@2.4.1 openspec instructions apply --change "$change_name" --json
npx --yes --package=@fission-ai/openspec@2.4.1 openspec validate "$change_name" --strict
```

`status` and `instructions apply` report artifact and task progress; strict
validation checks the OpenSpec artifacts. Review implementation evidence and
runtime behavior separately before archiving. The pinned `npx` invocation
works without a global OpenSpec installation.

The current verified-email registration change is
[`require-email-otp-registration`](openspec/changes/require-email-otp-registration/proposal.md).
Its Phase 3 implementation is local and uncommitted; Phase 4 production delivery
reliability and Phase 5 deployment remain pending. [Wivaah's documentation](docs/README.md)
is the reference for approved project policy and implementation status.
