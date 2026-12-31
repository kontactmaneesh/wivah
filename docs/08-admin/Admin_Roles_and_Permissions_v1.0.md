# Wivaah Admin Roles and Permissions

**Specification:** v1.0  
**Status:** Approved MVP decision  
**Decision date:** 2026-12-12

## 1. Approved role model

The initial Wivaah release has one administrative role: `ADMIN`. There are no separate `SUPER_ADMIN` or `SUPPORT_ADMIN` roles in the MVP. This is a single role definition; it does not require the platform to have only one individual administrator account.

## 2. Admin responsibilities

An Admin may, subject to backend authorization and audit controls:

- Review submitted profile revisions.
- Approve, reject, or request changes to profiles. Rejection and change requests require a reason.
- Review profile photos against the MVP checklist and approve or reject with a reason. See `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`.
- Review user reports and complaints.
- Suspend profiles or accounts when justified, with a recorded reason.
- Restore suspended profiles/accounts where permitted by the moderation policy.
- View moderation history and relevant audit records.

## 3. Security requirements

- MFA is mandatory for every Admin account.
- All privileged actions must be authorized by the backend, not merely hidden in the UI.
- Record actor, action, target, timestamp, outcome, and reason where applicable in the audit log.
- Admin accounts must use secure sessions and rate limits.
- Admins must not approve their own personal profile or photos.
- Access to private user information and original photos must be limited to what is necessary for the moderation task and audited.
- Destructive operations should be soft-delete/archive by default; permanent deletion requires a separately defined controlled process.

## 4. Operational safeguards

- Admin creation and removal are restricted to an authorised platform-owner operational process for the MVP; this is not a second in-product role.
- The MVP does not include a second-approver workflow. Critical actions remain fully audited. A second-approval requirement can be introduced later if operational risk warrants it.
- No separate support-admin permission set or support-only admin console is included.

## 5. Deferred decisions

The following are intentionally deferred: granular admin permission tiers, second-person approval, appeals workflow details, and automated risk scoring. They must be specified before implementation if brought into scope.

## 6. Change history

| Version | Date | Change | Status |
|---|---|---|---|
| 1.0 | 2026-12-12 | Established one `ADMIN` role; excluded `SUPER_ADMIN` and `SUPPORT_ADMIN` from MVP. | Approved |
