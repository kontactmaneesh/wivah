# Design

## Context

See [proposal.md](proposal.md) for motivation and [member-profile-editing/spec.md](specs/member-profile-editing/spec.md) for required behavior. The real editor is `ProfileDraftForm.tsx`; it currently renders one long form and already saves the owner's revision through `PATCH /api/v1/profiles/:profileId/draft`. `ProfileRevision` stores optional `heightCm`; partner height bounds currently exist only in the separate sample editor. Submission uses a saved revision ID and timestamp, then makes the revision read-only. Public and signed-in summaries use a server-side allowed-field projection and require an approved published revision.

## Goals / Non-Goals

**Goals:** Keep one owner draft as the source of truth while letting the UI navigate sections without losing edits. Reuse existing validation, submission, and privacy rules. Add only the persisted fields needed for optional partner height preferences. Make the member-view preview server-authorized and safe for an unpublished draft.

**Non-Goals:** Change candidate visibility of height, broaden public discovery, introduce photo upload, edit submitted revisions, or use partner preferences for recommendations. The sample editor does not become the production source of profile data.

## Decisions

### Contextual section editor

Render the six section choices within My Profile's content area, not in the global member sidebar. Keep the form state in a parent editor component and switch visible section panels, so switching sections retains unsaved values. Keep Save draft and the saved-state actions in a persistent action area. Use the existing shared field and button components, type roles, focus treatments, and responsive tokens. A compact section selector or wrapped navigation at narrow widths must remain keyboard accessible. This is preferable to six routes because route transitions would add draft-state recovery and unsaved-navigation complexity.

### Required-field progress

Use the existing six-field completion logic for visible progress. Distinguish an optional section's presence from submission readiness. Preserve conditional explanations as validation requirements when their triggering choices are selected. When a required field fails validation, show an error associated with that field and focus or link to its section. Do not turn optional physical or partner preferences into submission gates.

### Optional height persistence

Add nullable integer `preferredHeightMinCm` and `preferredHeightMaxCm` to `ProfileRevision` with an additive Prisma migration. Extend the owner draft DTO, response type, save mapping, and OpenAPI schema. Keep `heightCm` in the same revision but relocate its input into Physical details. Validate supplied values as positive whole-centimetre integers; do not add a product-specific upper bound in this change because the proposed 120–230 cm range is unapproved. Enforce min ≤ max when both preference bounds exist. Validate on the API and mirror feedback in the UI. A blank value remains null. Keep the current optimistic revision update and do not add these fields to public or signed-in candidate summaries. This avoids a separate preferences table for two optional values while preserving revision snapshots.

### Saved member-view preview

Add an owner-authenticated, no-store preview endpoint under `/api/v1/profiles/:profileId/preview`. Verify ownership; load the latest saved revision and section visibility; build a dedicated allowlisted member-view projection, sharing the same projection rules as member summaries where practical. The preview may bypass publication eligibility **only for the owner preview request**. It must return computed age rather than exact birth date, exclude contact details and partner preferences, and include a private-draft indicator. Do not expose an arbitrary `?preview=true` switch on public/member discovery endpoints. This keeps draft data inaccessible to other users.

The web editor loads the preview from the server. If local fields differ from the saved revision, first offer Save and preview or Discard changes and preview; Cancel stays in the editor. If save or preview fails, keep the editor open and show a retryable error. The preview has an explicit return to editing action. The existing Review & submit modal remains the owner confirmation using the saved revision and its timestamp. A preview alone never submits or publishes.

### Lifecycle and compatibility

Use the existing server-returned status for Draft, Pending review, Approved, Changes requested, and Rejected. For read-only states, the section navigation can still organize visible saved facts, but no inputs or Save draft appear. Existing drafts read the new nullable columns as null; existing clients can omit them from PATCH requests. The migration is additive and can be rolled back by reverting application code while retaining nullable columns; dropping columns later would require an explicit data-loss decision. Deploy the migration before API and web changes. Keep the local pilot's profile count and access rules unchanged.

## Risks / Trade-offs

- [Preview projection accidentally includes owner-private data] → Construct the response from an explicit server allowlist; test exact keys for draft, pending, and approved profiles. Never return the owner draft DTO directly.
- [Section navigation loses edits or hides errors] → Own draft state above panels; map each field to a section, surface an error summary, and move focus to the failing field.
- [Preview shows stale saved data] → Clearly label it as the saved revision and require Save or Discard when unsaved edits exist.
- [Concurrent saves or submission] → Retain the existing revision timestamp check and conflict response; refresh on conflict rather than overwriting.
- [New height fields leak through another API] → Add privacy regression checks on guest/member summaries, shortlist responses, and the owner preview.
- [A product height range is approved later] → Keep this change free of an unapproved range; record any later numeric bounds as a product decision and update API/UI validation together.

## Migration Plan

1. Add nullable revision columns and apply the additive Prisma migration locally.
2. Update API DTO, save/read mapping, preview endpoint, and OpenAPI contract. Verify old payloads and existing rows still work.
3. Add contextual web sections, completion guidance, and the preview journey. Verify desktop/mobile, keyboard, and screen-reader behavior.
4. Update profile field, privacy, decision, and implementation records with the shipped behavior, including that no product height range has been approved. If rollback is needed, revert the API/web release and leave the unused nullable columns until a separate safe cleanup.
