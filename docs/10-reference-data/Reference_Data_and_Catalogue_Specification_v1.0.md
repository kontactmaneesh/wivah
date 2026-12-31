# Wivaah Reference Data and Catalogue Specification

**Document version:** 1.0  
**Status:** Approved product direction; source/licence verification and implementation details remain tracked items  
**Decision date:** 13 December 2026  
**Scope:** India-only MVP

## 1. Purpose and scope

Wivaah MVP is limited to users and matrimonial profiles in India. The reference-data model must support Indian administrative locations and India-relevant catalogues for religion, community, education, profession and mother tongue/language.

International country, state/province and city catalogues are out of scope for the MVP. The data model should use stable internal identifiers so that future expansion does not require replacing profile foreign keys.

## 2. Core design principles

1. Wivaah owns stable internal IDs. External source codes are stored separately and must never be used as mutable display labels.
2. Reference records are versioned/managed independently from profile records.
3. A catalogue value already used by a profile must not be hard-deleted. Retire/deactivate it and preserve historical references.
4. Display labels, aliases, language/script variants and source metadata are separate fields.
5. Users cannot publish new catalogue values directly. They may request missing values; an authorised Wivaah admin reviews and publishes them.
6. The backend validates all submitted reference IDs and enforces catalogue status. The frontend is not a security boundary.
7. Do not force culturally inappropriate hierarchies where a category does not naturally have one.

## 3. Location catalogue

### 3.1 MVP hierarchy

`India → State/Union Territory → District → Sub-district → Locality`

The lowest level may represent a city, town, village or other recognised locality/local-body unit. The user-facing form may simplify selection to State/UT → District → City/Town/Village, with PIN code as a separate optional lookup/validation field. The database should retain parent-child relationships and administrative level/type.

### 3.2 Source direction

- **Primary India administrative source:** Government of India Local Government Directory (LGD) for administrative units and their official codes.
- **Country identity:** India is the only enabled country in MVP. Retain ISO 3166-1 alpha-2 (`IN`) as the country code convention.
- **PIN codes:** Maintain separately from the administrative hierarchy, using an authoritative India Post source or a verified licensed dataset. A PIN code must not be treated as a unique city identifier.
- **No GeoNames/international location feed in MVP.**

**Verification gate:** Before production import, engineering/product must verify the current LGD download/API access method, permitted reuse, attribution requirements, update cadence and source data quality. This specification records LGD as the selected source direction; it does not assert that a particular API or unrestricted licence has been validated.

### 3.3 Location data fields

Recommended logical fields:
- `id` — immutable Wivaah ID (UUID/ULID).
- `parent_id` — parent administrative unit.
- `level` — `COUNTRY`, `STATE_UT`, `DISTRICT`, `SUB_DISTRICT`, `LOCALITY`.
- `unit_type` — where available, e.g. `CITY`, `TOWN`, `VILLAGE`, `MUNICIPALITY`.
- `source_system` — e.g. `LGD`.
- `source_code` — official source identifier, nullable where unavailable.
- `name`, `local_name` and `aliases`.
- `is_active`, `effective_from`, `effective_to`.
- `source_updated_at`, `last_imported_at`.

Preserve historical code/name mappings when administrative boundaries or names change. Do not silently remap an existing profile to a different locality.

## 4. Other catalogues

| Catalogue | MVP structure | Source/ownership direction |
|---|---|---|
| Religion | Flat top-level list | Wivaah-managed; start with India-relevant values and allow admin-approved additions. |
| Community | Religion → Community → optional Sub-community | Wivaah-managed; hierarchy is optional where not meaningful. |
| Education | Education level → Qualification | Wivaah-managed India-relevant catalogue; use consistent qualification levels and labels. |
| Profession | Industry → Profession | Wivaah-managed, using India's National Classification of Occupations (NCO 2015) as a reference for mapping/coverage, not as a requirement to expose its full technical taxonomy in the UI. |
| Mother tongue/language | Language/mother-tongue value with aliases and optional script labels | Start from Census of India language/mother-tongue reference material; Wivaah manages aliases and approved additions. Do not restrict the catalogue to the 22 Scheduled Languages. |

For religion/community, education and profession, the exact initial value lists and taxonomy mappings must be curated and reviewed before launch. Do not infer a user's religion, caste/community, education or profession.

## 5. Catalogue ownership and change workflow

### 5.1 Roles

Only the existing MVP `ADMIN` role manages and publishes catalogue changes. No Super Admin or Support Admin role is introduced by this specification.

### 5.2 User request workflow

1. User selects `Other` where offered or submits a “Request a missing value” form.
2. Request captures the category, proposed label, optional parent selection and optional explanation.
3. The request is stored as pending and is not selectable by other users.
4. Admin reviews for duplication, spelling, appropriate parent, safety and relevance.
5. Admin may approve as a new catalogue value, map it to an existing value, reject it with a reason, or request clarification.
6. All admin actions are audit logged.

Free-text `Other` must not be treated as a canonical searchable catalogue value unless reviewed and mapped. Where the product temporarily stores an `Other` text answer, it must be clearly labelled as unverified and excluded from structured matching/filter facets until approved.

### 5.3 Admin maintenance

- Admin may create, rename display labels, add aliases, map duplicates, change parent relationships with migration safeguards, and deactivate entries.
- Admin may not hard-delete values referenced by profiles or historical revisions.
- Renames preserve stable IDs.
- Merges require a recorded old-to-new mapping and a controlled migration; historical revisions remain interpretable.
- Changes are recorded with actor, timestamp, reason, old value and new value.

## 6. Import and refresh process

- Location source imports are controlled, repeatable jobs; never overwrite Wivaah IDs.
- Import into staging, validate schema and parent relationships, produce a change report, then publish after review.
- New and changed external codes are reconciled by source code plus administrative context.
- Deactivations and boundary changes require review; do not automatically delete or remap referenced records.
- Review source availability and changes monthly, or according to the source's published update cadence.
- Review Wivaah-managed catalogues quarterly and whenever users submit meaningful missing-value requests.
- Record import batch ID, source URL/name, retrieval timestamp, source version/date, checksum where feasible, operator and result.
- Retain import logs and rollback/reconciliation capability.

## 7. API and UI expectations

- APIs return stable IDs, display labels, aliases where appropriate, active state and child availability.
- Child location endpoints accept a parent ID; the server verifies the parent level.
- Only active values are offered for new profile edits.
- Existing inactive values remain readable on historical profiles and revisions.
- Search and recommendation logic use canonical IDs, not display strings.
- The profile UI may show State/UT → District → City/Town/Village; internal location hierarchy remains richer.
- PIN code is a separate field and may be used as a validation or suggestion aid only after source verification.

Detailed endpoint paths and payloads belong in `../04-api/ADD.md`; physical table design belongs in `../03-database/DDD.md`.

## 8. Data quality, privacy and audit

- Never expose source technical codes as the user's primary display label.
- Do not infer or auto-populate sensitive identity categories.
- Catalogue requests may contain sensitive text; apply access controls and retention rules once the platform retention policy is approved.
- Admin catalogue actions are auditable.
- Validate referential integrity and prevent orphaned child entries.
- Keep aliases searchable but normalise them to one canonical ID.

## 9. Approved decisions

1. Wivaah MVP is India-only.
2. International location catalogues and GeoNames integration are out of scope.
3. Location hierarchy is India → State/UT → District → Sub-district → Locality.
4. LGD is the selected primary source direction for Indian administrative locations, subject to production access/reuse verification.
5. PIN codes are separate from the administrative location hierarchy.
6. Religion, community, education and profession are Wivaah-managed catalogues.
7. NCO 2015 is a profession reference/mapping aid; Census of India material is the starting reference for mother tongue/language.
8. Catalogue ownership is admin-managed. Users may request missing values.
9. Provide both an `Other` path and a request-to-add workflow, but unreviewed free text is not a canonical structured value.
10. Use optional/natural hierarchies: Religion → Community → optional Sub-community; Education level → Qualification; Industry → Profession.
11. The language catalogue is not limited to the 22 Scheduled Languages.

## 10. Remaining verification and implementation tasks

- Verify LGD download/API access, reuse terms, attribution and update cadence.
- Select and verify the authoritative PIN-code dataset/source and reuse terms.
- Curate and approve initial religion/community, education and profession value lists.
- Verify the exact Census language/mother-tongue source file, coding and reuse terms.
- Define exact import schedule, admin screens and request moderation SLA.
- Add concrete schema/table names and API contracts in DDD/ADD during implementation design.

These are implementation/source-verification tasks, not a reopening of the approved India-only product direction.
