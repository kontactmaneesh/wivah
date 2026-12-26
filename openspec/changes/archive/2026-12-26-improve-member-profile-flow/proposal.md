# Proposal

## Why

The signed-in My Profile page currently presents a long form, so members cannot easily see which details are required, where optional physical details belong, or how their saved information leads to review. A focused profile journey will make draft editing and submission easier to understand without adding mandatory input.

## What Changes

- Organize **My Profile** into contextual sections: Basic information, Physical details, Location, Education & career, About me, and Partner preferences. Show this section navigation only inside My Profile; retain the existing top-level member destinations elsewhere.
- Keep the six existing required facts and conditional explanations. Show progress as **required details completed out of six**, with optional fields clearly separate.
- Keep height as the only physical-appearance field: move the existing optional `heightCm` field into Physical details and add optional preferred minimum and maximum height to the real member draft. Validate supplied values as whole centimetres and require the preferred maximum to be at least the preferred minimum. This change does not set a product height range; the values will not block submission.
- Add an owner-only, member-view preview of the saved profile, separate from the existing saved-draft **Review & submit** confirmation. Unsaved changes must be saved or discarded before either saved-state preview or submission review.
- Keep Save draft, Pending review, admin approval, and publication as distinct states. Pending and approved revisions remain read-only under the current pilot rules.
- Preserve the approved Wivah typography, semantic colors, shared controls, accessibility, and responsive behavior.

## Capabilities

### New Capabilities

- `member-profile-editing`: Section-based owner editing, optional physical and partner-height fields, required-field guidance, and a safe member-view preview of saved profile data.

### Modified Capabilities

None. The existing `member-profile-submission` contract already covers saved-revision review, confirmation, and pending read-only behavior; this change adds a separate preview without altering that contract.

## Impact

- React member profile page, form and shared profile UI; profile draft types and API client.
- NestJS owner draft DTO/service, Prisma profile revision schema and migration, and the `/api/v1` OpenAPI contract for optional preferred heights.
- Profile field and privacy documentation, decision log, and implementation status as behavior is implemented.
- No new sign-in, admin decision, photo upload, recommendation score, interest, or contact-exchange flow.

## Decisions and references

- The current owner submission and admin visibility rules are recorded in [the decision log](../../../docs/DECISION_LOG.md) and [the member profile submission spec](../../specs/member-profile-submission/spec.md).
- Field definitions come from [the profile field specification](../../../docs/05-profile-specification/Wivah_Profile_Field_Specification_v1.0.md); presentation follows [the UI design system](../../../docs/02-architecture/UI_Design_System.md).
- The [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md) keeps partner preferences private. This proposal does not change candidate-facing height visibility. Whether height should appear in signed-in candidate summaries needs a separate explicit privacy decision before adding it there.
- The existing profile field document labels 120–230 cm as proposed and awaiting product-owner confirmation. This proposal does not adopt that range for personal or preferred height. Other physical-appearance fields, including complexion and body type, are out of scope.
