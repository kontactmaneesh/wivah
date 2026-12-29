# Local administrator pilot

The local admin pilot is a development-only moderation workflow. It is password-only for the local MVP and must not be enabled on a hosted or remotely reachable API. Production administrator MFA remains a release requirement.

## Configure

1. Start the local PostgreSQL service and apply migrations from the repository root:

   ```sh
   docker compose -f infrastructure/local/docker-compose.yml up -d
   npm run db:migrate --workspace=@wivah/api
   ```

2. In `apps/api/.env`, set `NODE_ENV=development`, `ADMIN_PILOT_ENABLED=true`, and `DATABASE_URL` to the local `wivah_dev` database. Set `PASSWORD_PILOT_RATE_LIMIT_SECRET` to a random secret of at least 32 bytes. Keep this file local and uncommitted.

3. From an interactive terminal, provision the one local administrator:

   ```sh
   npm run db:provision-admin --workspace=@wivah/api
   ```

   The command prompts for the email and a hidden password. The local MVP accepts 5–128 characters. It stores an Argon2id hash, refuses non-loopback databases, and allows resetting the password only when the same email is already the one active admin. It refuses to create a second admin or change a member account into an admin. It does not accept the password as a command-line argument.

   If sign-in returns `401 Unauthorized`, run the command again and enter the exact admin email shown on the login page. Set a fresh password; the command updates the hash for that same admin account. If it reports that the admin exists under another email, use that provisioned email instead. Never paste passwords into chat or commit them.

4. Start the API and web app (`npm run dev` from the repo root), then open `http://127.0.0.1:5173/admin/login`.

## Review a submitted profile

- Pending submissions appear at `/admin/reviews`.
- Open a submission to inspect its immutable submitted revision.
- Approval publishes that exact revision to signed-in members only.
- Requesting changes or rejecting requires a reason; the profile remains undiscoverable and the owner sees the reason in My Profile.
- If the owner resubmits after a changes request, the pending queue labels it **Resubmission**. Review detail shows the immediately previous reviewed revision and its feedback next to the current revision. The next decision applies to the current pending revision; earlier decisions remain in history.
- Admin decisions are retained in the local database. Draft content is not available through the review detail route.
- Member search uses `/api/v1/member/profiles/search` and member summaries use `/api/v1/member/profiles/{profileId}/summary`. Guest routes remain `PUBLIC` only.

This pilot has no MFA, self-service recovery, rejected-profile retry, photo moderation, or guest publication. The isolated PostgreSQL integration suite passed its correction and resubmission cases on 2026-12-27: the new submission time appeared in the pending queue, member access to the admin queue was denied, approval published the current correction to signed-in members, and another changes request or rejection retained earlier decision history. Browser and accessibility review are tracked separately in the implementation status. Do not treat this pilot as production-ready authentication.
