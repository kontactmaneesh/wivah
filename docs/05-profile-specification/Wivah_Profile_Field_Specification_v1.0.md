# Wivaah — Profile Field Specification

**Document:** Profile Field Specification  
**Proposed version:** 1.0  
**Applies to:** PRD, DDD and ADD  
**Status:** Proposed implementation specification — owner approval required before database migrations

> This specification expands the ten profile sections previously approved for Wivaah. The product owner approved the profile-field decisions recorded in Section 15 on 12 December 2026. It does not claim these exact fields were present in the original PDFs. Fields marked optional should remain optional in the MVP unless product/legal review changes the decision.

## 1. Global rules

- A profile is for an adult person aged 18 or older. Validate date of birth on the server; do not rely on browser validation.
- Store date of birth as a database `DATE`, not a timestamp. Calculate age when needed; do not store a separately editable age field.
- Store height in centimetres as an integer. Convert to display units in the UI if desired.
- Store country/state/city using stable identifiers where a maintained location dataset is available; otherwise use validated text initially and plan normalisation.
- Use controlled enums for values that power filters. Keep an `Other` option only where a companion text field is provided.
- Trim text, normalise whitespace and enforce maximum lengths on the backend.
- Do not accept HTML. Render user-provided text safely.
- Use `null` for unknown/not supplied values; do not use empty strings as database values.
- All profile fields belong to a profile revision. An approved published revision must not be overwritten by a draft edit.
- A field's presence in this specification does not mean it is visible to every viewer. Apply the privacy matrix.
- Do not collect government ID numbers, exact residential address, or unnecessary sensitive information in the MVP.

## 2. Requiredness conventions

- **Required:** must be supplied before profile submission.
- **Optional:** may be left blank.
- **Conditional:** required only when a related choice makes it relevant.
- Drafts may be incomplete. Submission validation enforces required fields.
- The backend is the final authority for validation.

## 3. Section 1 — Basic Information

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Profile display name | `displayName` | string | Required | 2–80 characters; trim whitespace; do not require legal name |
| Gender | `gender` | enum | Required | Proposed values: `WOMAN`, `MAN`, `NON_BINARY`, `SELF_DESCRIBED`, `PREFER_NOT_TO_SAY`; if self-described, require `genderDescription` |
| Date of birth | `dateOfBirth` | date | Required | Valid date; person must be at least 18; reject future dates |
| Height | `heightCm` | positive integer, centimetres | Optional | No product-specific minimum or maximum range is approved yet |
| Marital status | `maritalStatus` | enum | Required | `NEVER_MARRIED`, `DIVORCED`, `WIDOWED`, `SEPARATED`, `OTHER`; `OTHER` requires description |
| Profile headline | `headline` | string | Optional | 0–120 characters |
| About me | `aboutMe` | text | Optional | Defined in Section 9; avoid duplicate storage |

**Privacy:** display name may be a first name or chosen display name. Never expose legal name unless separately collected and explicitly authorised. Date of birth is private; show calculated age according to visibility policy.

## 4. Section 2 — Religion & Community

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Religion | `religion` | controlled string / reference ID | Optional | Select from maintained list; `OTHER` permits `religionOther` |
| Community | `community` | controlled string / reference ID | Optional | Dependent on religion where appropriate; allow `OTHER` |
| Sub-community | `subCommunity` | string | Optional | Max 100 characters |
| Mother tongue | `motherTongue` | controlled string / reference ID | Optional | Multiple values supported; one language may be marked as primary; store as related language selections or equivalent structured relation |
| Other languages | `languages` | string array / reference IDs | Optional | Maximum 10; deduplicate values |

**Privacy:** these fields can be sensitive. Do not make them public by default. The product must not infer or auto-populate religion/community from name, location or other attributes.

## 5. Section 3 — Location

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Country | `countryCode` | ISO country code string | Required | Valid ISO 3166-1 alpha-2 code |
| State / Province | `state` | string or reference ID | Conditional | Required when applicable for selected country |
| City | `city` | string or reference ID | Required | Max 100 characters; use supported location catalogue if available |
| Relocation preference | `relocationPreference` | enum | Optional | `OPEN`, `SAME_CITY`, `SAME_COUNTRY`, `SPECIFIC_LOCATIONS` |
| Preferred locations | `preferredLocations` | array | Conditional | Required when preference is `SPECIFIC_LOCATIONS`; max 10 |

**Privacy:** show city only when permitted by profile visibility. Never collect or display a full residential address in the matrimonial profile.

## 6. Section 4 — Education

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Highest qualification | `highestQualification` | controlled string / reference ID | Optional | Select from maintained list; allow `OTHER` |
| Qualification details | `qualificationDetails` | string | Optional | Max 150 characters |
| Institution / University | `institution` | string | Optional | Max 150 characters |
| Graduation year | `graduationYear` | integer | Optional | Plausible year; cannot be in the future beyond current calendar year |
| Additional education | `additionalEducation` | array of objects | Optional | Max 5 entries; same validation as above |

## 7. Section 5 — Career

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Employment status | `employmentStatus` | enum | Optional | `EMPLOYED`, `SELF_EMPLOYED`, `BUSINESS`, `STUDENT`, `NOT_WORKING`, `OTHER` |
| Profession / Occupation | `profession` | string or reference ID | Optional | Max 120 characters |
| Employer / Organisation | `employer` | string | Optional | Max 120 characters |
| Work location | `workLocation` | string | Optional | City/region only; max 100 characters |
| Annual income range | `annualIncomeRange` | enum | Optional | Configurable bands; do not collect exact salary in MVP |
| Currency | `incomeCurrency` | ISO 4217 code | Conditional | Required only when income range is supplied |

**Privacy:** career details are registered-user-only by default in the proposed privacy policy. Do not expose exact compensation; the MVP stores a range only.

## 8. Section 6 — Family Details

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Family type | `familyType` | enum | Optional | `NUCLEAR`, `JOINT`, `OTHER` |
| Family values | `familyValues` | enum | Optional | `TRADITIONAL`, `MODERATE`, `LIBERAL`, `OTHER`; avoid treating labels as objective facts |
| Father status / occupation | `fatherDetails` | string | Optional | Max 120 characters; avoid unnecessary personal data |
| Mother status / occupation | `motherDetails` | string | Optional | Max 120 characters |
| Siblings | `siblings` | array of objects | Optional | Each entry: relationship, count/status as needed; max 10 entries |
| Family location | `familyLocation` | string | Optional | City/region only; max 100 characters |
| Family description | `familyDescription` | text | Optional | Max 500 characters |

**Privacy:** family details are not public by default. Do not collect relatives' phone numbers, email addresses or exact addresses in this section.

## 9. Section 7 — Lifestyle

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Diet preference | `dietPreference` | enum | Optional | `VEGETARIAN`, `NON_VEGETARIAN`, `EGGETARIAN`, `VEGAN`, `OTHER`, `PREFER_NOT_TO_SAY` |
| Smoking | `smoking` | enum | Optional | `NO`, `OCCASIONALLY`, `YES`, `PREFER_NOT_TO_SAY` |
| Alcohol | `alcohol` | enum | Optional | `NO`, `OCCASIONALLY`, `YES`, `PREFER_NOT_TO_SAY` |
| Hobbies / Interests | `hobbies` | string array | Optional | Max 15 items; each max 40 characters |
| Lifestyle description | `lifestyleDescription` | text | Optional | Max 500 characters |

These are personal disclosures. Do not infer values. Provide a prefer-not-to-say option where appropriate.

## 10. Section 8 — Partner Preferences

All partner preferences are optional. A user may leave any preference open.

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Preferred minimum age | `preferredAgeMin` | integer | Optional | 18–100 |
| Preferred maximum age | `preferredAgeMax` | integer | Optional | 18–100; must be >= minimum when both supplied |
| Preferred minimum height | `preferredHeightMinCm` | positive integer, centimetres | Optional | No product-specific minimum or maximum range is approved yet |
| Preferred maximum height | `preferredHeightMaxCm` | positive integer, centimetres | Optional | No product-specific minimum or maximum range is approved yet; must be >= minimum when both supplied |
| Preferred marital statuses | `preferredMaritalStatuses` | enum array | Optional | Values from marital status enum |
| Preferred religions | `preferredReligions` | string/reference array | Optional | Max 20; empty means no preference |
| Preferred communities | `preferredCommunities` | string/reference array | Optional | Max 20 |
| Preferred locations | `preferredLocations` | array | Optional | Max 20 |
| Preferred education | `preferredEducation` | string/reference array | Optional | Max 20 |
| Preferred professions | `preferredProfessions` | string/reference array | Optional | Max 20 |
| Additional expectations | `additionalExpectations` | text | Optional | Max 500 characters |

Do not interpret an omitted preference as a rejection of other candidates. Search matching rules must be documented separately and must not silently infer sensitive preferences.

## 11. Section 9 — About Me

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Personal description | `aboutMe` | text | Optional | Max 1,000 characters; plain text; safe rendering |
| Profile headline | `headline` | string | Optional | Max 120 characters |

Avoid storing duplicate copies of `aboutMe` or `headline` in multiple sections. The canonical fields are defined in Section 1.

## 12. Section 10 — Photos

Photo bytes are stored in private Cloudflare R2. PostgreSQL stores metadata only.

| Display label | API / DB field | Type | Required | Validation / notes |
|---|---|---|---|---|
| Photo object key | `objectKey` | string | System-generated | Never accept arbitrary object keys from client |
| Original filename | `originalFilename` | string | System-generated/validated | Sanitise; max 255 characters |
| MIME type | `mimeType` | enum | Required | `image/jpeg`, `image/png`, `image/webp` |
| File size | `fileSizeBytes` | integer | Required | Greater than 0 and at most 5 MB |
| Display order | `displayOrder` | integer | Required | Non-negative; unique within a profile revision |
| Moderation status | `moderationStatus` | enum | System-managed | `PENDING`, `APPROVED`, `REJECTED`, `REMOVED` |
| Processing status | `processingStatus` | enum | System-managed | `UPLOADING`, `PROCESSING`, `READY`, `FAILED`, `EXPIRED` |
| Is primary | `isPrimary` | boolean | Required | At most one primary approved photo per published revision |

MVP limits: JPEG, PNG and WebP; 5 MB per photo; maximum 5 photos per profile. Validate actual file content, not only the filename or browser-provided MIME type. Do not expose an image until its moderation and publication rules are satisfied.

## 13. Cross-field and submission validation

Before a profile revision can be submitted:

- `displayName`, `gender`, `dateOfBirth`, `maritalStatus`, `countryCode` and `city` must be valid.
- Date of birth must establish that the profile subject is at least 18 years old.
- `SELF_DESCRIBED` gender requires `genderDescription`.
- `OTHER` values require their corresponding description.
- A supplied minimum preference must not exceed its maximum.
- Conditional fields must be supplied when their controlling option requires them.
- Arrays must respect item limits and must not contain duplicates.
- Text fields must respect length limits and safe-content rules.
- Photos are optional for draft creation and submission. Before a profile can become publicly discoverable, it must have at least one approved photo.

## 14. Suggested TypeScript contract

This is a conceptual contract, not a replacement for generated OpenAPI types:

```ts
type ProfileVisibility = "PUBLIC" | "REGISTERED_USERS" | "PRIVATE";

type MaritalStatus =
  | "NEVER_MARRIED"
  | "DIVORCED"
  | "WIDOWED"
  | "SEPARATED"
  | "OTHER";

interface ProfileBasicInformation {
  displayName: string;
  gender: string;
  genderDescription?: string;
  dateOfBirth: string; // YYYY-MM-DD
  heightCm?: number;
  maritalStatus: MaritalStatus;
  headline?: string;
  aboutMe?: string;
}

interface ProfileLocation {
  countryCode: string;
  state?: string;
  city: string;
  relocationPreference?: string;
}
```

The full API DTOs must be defined in the NestJS application and published through Swagger/OpenAPI. Avoid maintaining a second, divergent hand-written API schema in the frontend.

## 15. Approved decisions — 12 December 2026

The product owner approved the following decisions. They are binding working MVP defaults and replace the earlier confirmation questions:

1. Gender values: `WOMAN`, `MAN`, `NON_BINARY`, `SELF_DESCRIBED`, `PREFER_NOT_TO_SAY`.
2. Marital status values: `NEVER_MARRIED`, `DIVORCED`, `WIDOWED`, `SEPARATED`, `OTHER`.
3. Religion/community, education, career and family details are optional.
4. Income is optional and represented by configurable annual bands: below 3 LPA, 3–5, 5–10, 10–20, 20–30, 30–50, 50 LPA+, and `PREFER_NOT_TO_SAY`. Exact salary is not collected. INR is the only enabled currency in the initial India MVP; store the ISO 4217 code `INR`.
5. Use country/state/city master data with stable IDs where available. Country codes follow ISO 3166-1 alpha-2.
6. Multiple mother tongues are supported; one may be marked primary.
7. Photos are optional at draft creation and submission. At least one approved photo is required before public discoverability.
8. Store `displayName` only in the matrimonial profile. Do not collect a separate legal name in the MVP. Account registration name is separate and is not automatically exposed.

### Still to finalise before implementation

- Exact privacy visibility for each field/section, including public gender and marital status, and photo preview behaviour.
- Exact catalogue provider/source and update process for country, state, city, religion, community, education, profession and languages.
- Whether income bands need region-specific configuration beyond INR in later releases.
- Exact SQL/Prisma representation and migration plan for language selections and catalogue references.

## 16. Downstream document impact

- **PRD:** include these ten sections and submission validation rules.
- **DDD:** define typed columns, enums, arrays/relations and revision-scoped photo metadata.
- **ADD:** define create/update/submit DTOs, validation errors and response privacy shaping.
- **UI/UX:** build a ten-section wizard with draft saving, completion indicators and clear validation messages.


### MVP photo lifecycle reference

The complete MVP lifecycle, transitions, admin checklist, retry behaviour and 24-hour abandoned-upload cleanup are defined in `../11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`. Processing state and moderation status are separate dimensions.
