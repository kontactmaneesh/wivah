# Interim authentication design

## Context

The current signup flow verifies email OTP before creating the account, session, and private profile revision. The Prisma `User` model requires an email. The session guard currently rejects users without `emailVerifiedAt`, and the dashboard reads the primary draft through the signed-in profiles API. The approved password flow changes account access and requires a path that supports mobile-only users. See [the proposal](proposal.md).

## Goals / Non-Goals

**Goals:** Reuse Wivah's auth module, Prisma, member editor, and server-side session model. Preserve the existing account and profile IDs across the transition.

**Non-Goals:** A public rollout, password enrollment for old OTP accounts, new OTP channels, secondary contact enrollment, admin MFA, or a separate auth service.

## Decisions

| Area | Proposed approach | Rationale |
|---|---|---|
| Account data | Add optional mobile and password verifier fields to the existing account model. Allow email to be absent for a mobile-only account. Enforce unique normalized identifiers and require an identifier for password accounts in the database. Keep existing contact verification independent of account status. | The MVP needs up to one email and one mobile per account. The existing account model can preserve profile and session relations without adding a separate identity service or contact table for this change. |
| Registration | Use one backend transaction for the account, member role, private first revision, and session. Reuse the current profile input rules and keep the dashboard's primary-profile lookup. | A failed signup must not leave an account without its signup draft or allow a competing request to overwrite credentials. |
| Session authorization | Reuse the opaque `wivah_session` cookie, server-side store, and CSRF checks. Update the guard to recognize eligible password sessions without globally treating a contact as verified or relaxing account status restrictions. | Current verification checks also protect existing OTP sessions. Separate session eligibility from contact ownership in the password path. |
| Local test data | Use fresh fictitious identifiers for password signup in `wivah_dev`. Keep existing OTP test account IDs, profile drafts, and verification state as they are. | Reusing an existing identifier should exercise the duplicate response. It should never convert the old account or overwrite its profile. |

## Approved local pilot access

Pilot members can sign in, see their saved name on the dashboard, and read or edit their own private draft. Enforce draft ownership and pilot access on the API. Publishing, member interactions, and password recovery are deferred. A public rollout needs a separate decision about recovery and access with unverified contacts.

## Risks / Trade-offs

- **Identifier conflicts:** Report normalization collisions before enforcing constraints. Resolve collisions explicitly. Keep ownership and merges outside automated migration.
- **Future public rollout:** If existing OTP accounts need to switch to passwords, review and verify the enrollment and cutover separately before retiring their sign-in path.
- **Unverified contact access:** Continue using the application's account and role checks. Apply the approved access policy at the API boundary and distinguish account sign-in from contact verification in the UI.

## Migration plan

1. Inventory existing auth states and normalized contacts before writing the migration. Test an additive migration and its constraints against a local copy with existing email users, drafts, and sessions.
2. Exercise both password signup channels locally. Check that existing OTP test rows and private drafts survive the schema change, and that normal signup cannot reuse their reserved identifiers.
3. For local rollback, disable the pilot and keep the additive schema and account data. A public deployment needs a separate rollout and rollback plan that preserves access for password accounts and any existing OTP members.

## Approved password and rate limit rules

These are approved settings for the local pilot. Review them again before a public release.

- **Password entry:** Accept 5–128 Unicode code points in the local pilot, with spaces and password manager paste and autofill. Normalize Unicode to NFC consistently for registration and login. Keep spaces as entered and use the whole password. Reject commonly used or compromised passwords against a local blocklist. The browser loads the limits from the pilot availability endpoint.
- **Production recommendation:** Use a 15-character minimum for password-only sign-in or at least 8 when a second factor is required at sign-in. Confirm this policy separately before rollout. [NIST password guidance](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwords)
- **Password storage:** Store a salted Argon2id hash with a unique random salt. Start with 19 MiB memory, 2 iterations, and parallelism of 1. Check latency and memory use with the chosen library and increase the cost if measurements support it. Keep passwords out of logs and responses. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

The limits below are Wivah defaults per rolling 15-minute window. Use separate counters for signup and login. Apply both identifier and IP limits. Return a generic `429` with `Retry-After` when either limit is reached. Restrict attempts temporarily and apply the same rules to known and unknown identifiers. [OWASP login throttling guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#login-throttling)

| Operation | Per normalized identifier | Per IP |
|---|---:|---:|
| Signup | 5 attempts | 20 attempts |
| Login | 10 attempts | 50 attempts |

Use the `@zxcvbn-ts/language-common` common password dictionary on the API, with the dependency version pinned in the lockfile. Rate limit counters use keyed digests of the normalized identifier and client IP. Pilot sessions have an explicit authentication method and can only enter routes that opt in. Review public signup's externally distinguishable success before production rollout.
