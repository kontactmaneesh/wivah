# Wivaah Documentation

This folder contains the product and engineering documentation for Wivaah. OpenSpec proposals and acceptance scenarios live in [`openspec/`](../openspec), with links back to the approved decisions in this folder.

## Document structure

Current build progress and implementation next steps are tracked in
[`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md).

```text
docs/
├── IMPLEMENTATION_STATUS.md
├── DECISION_LOG.md
├── 01-product/
│   └── PRD.md
├── 02-architecture/
│   ├── SDAD.md
│   └── UI_Design_System.md
├── 03-database/
│   └── DDD.md
├── 04-api/
│   └── ADD.md
├── 05-profile-specification/
│   └── Wivaah_Profile_Field_Specification_v1.0.md
├── 06-privacy/
│   └── Wivaah_Privacy_Matrix_v1.2.md
├── 07-authentication/
│   ├── Authentication_Decisions_v1.0.md (historical)
│   ├── Authentication_Decisions_v1.1.md
│   ├── Authentication_Session_Specification_v1.0.md (historical)
│   └── Authentication_Session_Specification_v1.1.md
├── 09-discovery/
│   └── Discovery_and_Matching_Decisions_v1.1.md
└── README.md
```

## Core documents

| Folder | File | Purpose |
|---|---|---|
| `01-product` | `PRD.md` | Product requirements and scope |
| `02-architecture` | `SDAD.md` | System design and architecture |
| `02-architecture` | `UI_Design_System.md` | Shared typography, color, controls and accessibility guidance |
| `03-database` | `DDD.md` | Database design and data model |
| `04-api` | `ADD.md` | API design and contracts |

## Supporting specifications

- `05-profile-specification/`: approved profile sections, fields, types and validation rules.
- `06-privacy/`: approved MVP profile visibility, viewer projections, photo-preview and moderator-access rules.

## Decision status — 12 December 2026

- Profile-field decisions: **Approved**.
- Privacy matrix: **Approved for MVP**.
- PRD, SDAD, DDD and ADD: updated to reflect both approved decision sets.
- Authentication and session decisions v1.1: **Approved 2026-12-31**; Phase 3 is being implemented locally. Production delivery scheduling, retention and release gates remain open.
- Operational backup/restore and incident targets: **Still open**.

These documents are working drafts reconstructed from project decisions in the conversation; they have not been verified line-by-line against the original PDFs. Update relevant documents together whenever an approved product or technical decision changes.


## Authentication decision — current v1.1

New members must verify email with OTP before setting a password. Returning members use email/password; eligible legacy mobile/password access remains. Recovery uses verified-email OTP; mobile is optional and SMS is deferred. See `07-authentication/Authentication_Decisions_v1.1.md`, `Authentication_Session_Specification_v1.1.md`, and `04-api/openapi/member-authentication-v1.0.yaml`.


## Authentication baseline — 12 December 2026

Historical 2026-12-12 baseline: passwordless OTP login. Superseded for the interim flow on 2026-12-17 by email-or-mobile plus password, with contacts left unverified. Future OTP must support both email and SMS/mobile; its use cases and SMS provider remain undecided. Session targets remain multiple concurrent devices, 30-minute idle expiry and a 7-day absolute lifetime. Current-device/all-device logout remains required. Interim password recovery is not yet decided. See `07-authentication/`.

Keep this README and all affected core documents updated whenever a project decision is approved. Proposed defaults must remain labelled as proposals until user approval.


## Latest approved decision — Admin roles

As of 2026-12-12, Wivaah MVP uses only one admin role: `ADMIN`. `SUPER_ADMIN` and `SUPPORT_ADMIN` are excluded from the initial release. See `08-admin/Admin_Roles_and_Permissions_v1.0.md`.



## Latest approved decision — Discovery approach

As of 2026-12-13, Wivaah MVP will support **both manual profile search and preference-based recommended matches**. Exact filters, matching/ranking logic, sorting and refresh behaviour remain open. All discovery responses must enforce approval, publication, privacy and access rules server-side. See `09-discovery/Discovery_and_Matching_Decisions_v1.0.md`.


## Latest approved discovery decisions — 2026-12-13

- Manual search and automatic recommendations are both included in the MVP.
- Catalogue/set-valued search filters support multiple selections. Values within one filter use OR semantics; separate filter categories use AND semantics.
- Wivaah MVP is India-only. Location data follows State/UT → District → Sub-district → Locality (with India as the sole enabled country); PIN code is separate.
- Sort options are Recommended, Recently Joined, Age: Low to High and Age: High to Low.
- The exact recommendation ranking/scoring algorithm remains pending and must be specified separately.

When a decision is approved, update every affected document and increment its document version. Keep proposed and pending items clearly distinguished from approved decisions.


## Latest approved decision — Recommended matching (2026-12-13)

- Users choose `MANDATORY` or `FLEXIBLE` for each supported partner preference.
- Weighted score out of 100: age 20, location 15, religion/community 15, education 10, profession/career 10, mother tongue 10, lifestyle 10, family preferences 5, height 5.
- A small configurable freshness bonus is approved; its numeric magnitude remains open for calibration and cannot override mandatory criteria.
- Incomplete approved profiles may appear with a lower confidence/quality treatment.
- Previously viewed profiles are suppressed from automatic recommendations for 30 days, but remain discoverable through manual search.
- Display the compatibility percentage as preference alignment, not relationship-success prediction.
- Matching remains a module within the NestJS modular monolith.

See `09-discovery/Discovery_and_Matching_Decisions_v1.0.md` (document version 1.2).


## Decision history — 2026-12-13

- **APPROVED — Recommendation Behaviour v1.0:** normalised weighted score; mandatory preferences selected by the user; missing data excluded from denominator rather than treated as mismatch; freshness bonus up to 3 points; top three match explanations; recalculate on profile/preference changes; nightly refresh; 15-minute cache with relevant invalidation. See `09-discovery/Recommendation_Behaviour_Specification_v1.0.md`.


## Reference data

- Approved India-only catalogue direction and governance: `10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`.
- International location catalogues and GeoNames are out of scope for MVP.
- LGD, Census of India and NCO 2015 source directions are subject to the verification gates documented in the specification.

## Documentation package v2.2

This package records the approved India-only reference-data direction. It does not close the separate open workstreams for SMS delivery, retention/deletion, operations or MVP contact exchange. Photo operations are specified in the v2.4 release.


## Documentation package v2.3 — email-only OTP MVP (2026-12-13; historical)

This release recorded the previous email-only OTP policy. It was superseded for the interim registration/login flow on 2026-12-17. Resend remains selected for future email OTP delivery; future SMS/mobile OTP is also required, with provider and operations still open.

Other open workstreams include SMS provider selection/compliance for the future OTP milestone; data retention/deletion; backup/restore and incident operations; MVP contact exchange.

## Documentation package v2.5 — interim password auth and future dual-channel OTP (2026-12-17)

The interim registration/login flow accepts email or mobile plus password, sends no OTP, and keeps contacts unverified. Use generic responses and do not expose contact existence. Future OTP delivery must support email and mobile/SMS; Resend remains selected for email and the SMS provider/use cases remain open. This decision is documented but not implemented in code yet; see `IMPLEMENTATION_STATUS.md` and the authentication specifications.


## Documentation package v2.4 — MVP photo operations (2026-12-13)

This release adds the approved MVP photo lifecycle, processing/moderation states, Admin checklist, retry behaviour and 24-hour incomplete-upload cleanup. See `11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`. General data retention/deletion remains deferred.

## Approved decision — Public landing page and guest discovery (2026-12-15)

Guests may browse and search approved, published `PUBLIC` profiles without an account, using the privacy-safe public projection. The MVP guest search offers Bride/Groom only (Bride initially selected), plus city, age, and broad profession/education filters; there is no All option. Sign-in is required to shortlist or express interest. Messaging and contact exchange remain outside the MVP. Moderation-approved profiles use the **Approved** label; the MVP does not claim identity-document verification. Other supported gender values do not appear through the Bride/Groom guest search and are a follow-up to review before broader public launch. OTP entry is separate from the landing page, and temporary images will be used during development. See the PRD, API design, architecture and privacy matrix.
# Local admin pilot setup

- Admin pilot provisioning and review steps: [`08-admin/Local_Admin_Pilot_Setup.md`](08-admin/Local_Admin_Pilot_Setup.md)
