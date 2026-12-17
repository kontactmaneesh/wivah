# Interim authentication design

## Context

The current signup flow verifies email OTP before creating the account, session, and private profile revision. The Prisma `User` model requires an email. The session guard currently rejects users without `emailVerifiedAt`, and the dashboard reads the primary draft through the signed-in profiles API. The approved password flow changes account access and requires a path that supports mobile-only users. See [the proposal](proposal.md).

## Goals / Non-Goals

**Goals:** Reuse Wivah's auth module, Prisma, member editor, and server-side session model. Preserve the existing account and profile IDs across the transition.

**Non-Goals:** New OTP channels, secondary contact enrollment, admin MFA, or moving auth into a separate service.

## Decisions

| Area | Proposed approach | Rationale |
|---|---|---|
| Account data | Add optional mobile and password verifier fields to the existing account model. Allow email to be absent for a mobile-only account. Enforce unique normalized identifiers and require an identifier for password accounts in the database. Keep existing contact verification independent of account status. | The MVP needs up to one email and one mobile per account. The existing account model can preserve profile and session relations without adding a separate identity service or contact table for this change. |
| Registration | Use one backend transaction for the account, member role, private first revision, and session. Reuse the current profile input rules and keep the dashboard's primary-profile lookup. | A failed signup must not leave an account without its signup draft or allow a competing request to overwrite credentials. |
| Session authorization | Reuse the opaque `wivah_session` cookie, server-side store, and CSRF checks. Update the guard to recognize eligible password sessions without globally treating a contact as verified or relaxing account status restrictions. | Current verification checks also protect existing OTP sessions. Separate session eligibility from contact ownership in the password path. |
| Existing accounts | Reserve existing identifiers during new signup. Keep the existing user row and profile when enrolling a first password after the approved proof. | Re-registration or account duplication could grant access to someone else's account or strand the original profile. The ownership proof route is pending. |

## Risks / Trade-offs

- **Identifier conflicts:** Report normalization collisions before enforcing constraints. Resolve collisions explicitly. Keep ownership and merges outside automated migration.
- **Stranded OTP accounts:** Resolve the first password enrollment approach and cutover before retiring existing sign-in. Verify the chosen approach on representative OTP accounts and private drafts.
- **Unverified contact access:** Continue using the application's account and role checks. Apply the approved access policy at the API boundary and distinguish account sign-in from contact verification in the UI.

## Migration plan

1. Inventory existing auth states and normalized contacts before writing the migration. Test an additive migration and its constraints against a local copy with existing email users, drafts, and sessions.
2. Add the password path behind a controlled cutover with the previous path still available as needed for the approved transition. Preserve ownership and verification data throughout.
3. Exercise both signup channels, current sessions, and first password enrollment before enabling the password path for real users. Retire the old signup and login entry points only after the approved migration plan is ready.
4. For rollback, disable new password signup and keep the additive schema and account data. Prepare a compatible access or support path for password-only accounts before cutover. Avoid returning them to a version that requires a verified email.

## Decisions pending before implementation

- **Existing OTP members:** Decide the proof and enrollment path and when old login ends. Consider recent real email verification for enrollment where delivery is available. A local fixed code is only for development.
- **Unverified members and recovery:** Define the available features, the interim recovery/support policy, and the release gate for real accounts. The approved boundary excludes using unverified contacts as a recovery channel.
- **Password and throttling policy:** Approve password validation, adaptive hashing parameters, and the limits and failure behavior for signup and login. Finalize payloads and status codes in OpenAPI with those decisions in hand.
