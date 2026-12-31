# Wivaah — Privacy Matrix

**Version:** 1.2
**Status:** APPROVED for the Wivaah MVP; guest-experience updates approved 15 December 2026; mutual contact sharing approved 29 December 2026
**Scope:** Profile visibility, viewer-specific projections, photo previews and moderation access.

This matrix is authoritative for MVP privacy behaviour. The backend enforces it across discovery, profile cards, profile details, recommendations, shared links, photo delivery and exports. A shared URL never bypasses authorization.

## 1. Approved decisions

1. Public profiles may show gender and marital status.
2. Owners configure visibility at the **section level**, supported by three presets: `PUBLIC`, `REGISTERED_USERS`, and `PRIVATE`. A section may be more restrictive than the profile preset. The preset never overrides platform-protected fields.
3. Religion/community, family and lifestyle sections are hidden from registered users by default. The owner may explicitly opt each section into registered-user visibility. They are not included in the public projection in the MVP.
4. Public photo preview is allowed only when the owner explicitly enables it **per photo**, and only after that photo is approved. Originals remain private.
5. Public education/career preview is limited to highest qualification, broad profession/occupation and industry, when the relevant section is public. Institution name, graduation year, employer name, income and detailed work location are not public.
6. Moderators see calculated age and an age-eligibility result, not exact date of birth in the standard moderation interface. Any exceptional operational access to DOB must be separately authorized, purpose-limited and audited; it is not part of ordinary moderation.
7. Anonymous guests may browse/search and open only approved, published profiles with `PUBLIC` visibility, using exactly the public projection defined here. Guest filtering is limited to city, age range and broad profession/education values that are themselves visible in that projection.
8. The UI may label moderation-approved profiles **Approved**. Do not claim identity verification; government identity-document verification is outside the MVP.
9. The MVP guest-search selector has only Bride and Groom options (Bride selected initially), mapped to `WOMAN` and `MAN` profiles. Other supported gender values are not returned by either guest-search option; public profile URLs continue to use the normal public projection. Revisit this guest-search limitation before broader public launch.
10. A signed-in owner may open a saved-revision member preview of their own draft. It is private, uncached (`Cache-Control: private, no-store`), and uses a dedicated server-side allowlist. It does not expose exact date of birth, account contact details, height, partner preferences, or unsaved browser edits, and opening it does not change profile or revision status.
11. After an accepted interest, both participants may view each other's current saved email and/or mobile through a dedicated authenticated, uncached response. Sending records the sender's consent conditional on acceptance, and accepting records the recipient's consent. Interests predating this rule require separate consent from both participants. Contact values never appear in discovery, profile summaries or interest list payloads. The local pilot does not require contact verification. Consent applies to current account contacts for that interest. Later contact changes become visible automatically. The separate requirement to notify the other participant without including contact values is tracked in the [Notifications backlog](../../openspec/changes/contact-change-notifications/proposal.md) and remains unimplemented.

## 2. Field and section access matrix

| Data field / group | Public visitor | Signed-in eligible user | Owner / authorized guardian | Admin reviewer / moderator |
|---|---|---|---|---|
| Display name | Yes, for eligible `PUBLIC` profile | Yes, subject to profile access | Yes | Yes, as needed |
| Calculated age | Yes, for eligible `PUBLIC` profile | Yes, subject to profile access | Yes | Yes |
| Exact date of birth | No | No | Yes | No in standard moderation UI |
| Gender and marital status | Yes, for eligible `PUBLIC` profile | Yes, subject to section/profile access | Yes | Yes, as needed |
| Religion and community | No | Only with owner opt-in for registered users | Yes | Only if needed for moderation |
| Mother tongue / languages | No in public projection | Subject to section visibility | Yes | Only if needed |
| Country and city | City/country only if Location section is public | Subject to section/profile access | Yes | Yes, as needed |
| Education | Limited preview only if Education section is public | Selected details subject to section visibility | Yes | Yes, as needed |
| Career | Broad profession/industry only if Career section is public | Selected details subject to section visibility | Yes | Yes, as needed |
| Family details | No | Only with owner opt-in for registered users | Yes | Only if needed for moderation |
| Lifestyle | No | Only with owner opt-in for registered users | Yes | Only if needed for moderation |
| Partner preferences | No | No by default; not part of discovery projection | Yes | Restricted, only if needed |
| Owner saved-revision preview | Not available | Not available for another member | Allowlisted member-view fields from the owner's saved revision only | Not available |
| Headline / About Me | Approved content if section/profile is public | Subject to section/profile access | Yes | Yes, as needed |
| Photos | Approved photo only when public preview is enabled for that photo | Approved photos when profile/section access permits | Yes | Moderation access to submitted image |
| Phone / email | No | Only for the other participant after accepted interest and both consents | Owner manages own account details; may consent to share with an accepted-interest participant | Restricted operational access only when necessary and audited |
| Exact residential address | No | No | Not collected in matrimonial profile | No, except separately authorized lawful operational need |
| Family contact details | No | No | Not collected in profile | No |
| Guardian access / consent records | No | No | Owner can view and revoke grants | Restricted and audited |
| Age-verification outcome | No | No | Owner may see account/profile verification status where relevant | Yes, pass/fail or equivalent outcome |

## 3. Section visibility defaults

| Section | Default audience | Owner controls |
|---|---|---|
| Basic Information | Public projection for eligible public profile | Section-level visibility; platform-protected DOB remains hidden |
| Religion & Community | Private | May enable registered-user visibility; not public in MVP |
| Location | Public city/country projection | Section-level visibility; exact address is never collected |
| Education | Registered users | May enable limited public preview |
| Career | Registered users | May enable broad public preview |
| Family Details | Private | May enable registered-user visibility |
| Lifestyle | Private | May enable registered-user visibility |
| Partner Preferences | Private | No public or ordinary registered-user projection in MVP |
| About Me | Public | Section-level visibility |
| Photos | Registered-user access subject to authorization | Public preview opt-in separately for each approved photo |

The owner may choose a profile preset (`PUBLIC`, `REGISTERED_USERS`, `PRIVATE`) and configure section overrides. A more restrictive section setting always wins. Platform-protected data is never exposed by a preset.

## 4. Photo delivery requirements

- Keep the Cloudflare R2 bucket private.
- Public preview requires both photo moderation approval and explicit per-photo public-preview opt-in.
- Public previews must use a derived, appropriately resized/watermarked asset; never expose the original object.
- Registered-user and owner/guardian image delivery requires authorization before issuing a short-lived signed URL.
- Do not expose object keys, storage credentials or permanent public object URLs.
- Revoking preview/access must invalidate application-level access immediately; signed URL lifetime must be kept short to bound residual access.
- Rejected, removed, pending and unapproved-revision photos are not delivered to ordinary viewers.

## 5. Enforcement rules

1. `PUBLIC`: eligible for public discovery, but only the approved public projection is returned.
2. `REGISTERED_USERS`: accessible only to authenticated, eligible accounts; section-level rules still apply.
3. `PRIVATE`: excluded from discovery and accessible only to the owner and explicitly authorized delegates, plus tightly controlled admin operations.
4. Section visibility is evaluated server-side for every read path. Never rely on React/UI hiding to protect data.
5. Contact exchange is a separate consent-based workflow; profile visibility never reveals phone/email.
6. Guardian access is explicit, scoped, auditable and revocable. A guardian receives no more permission than the owner granted.
7. Admin access is role-based, least-privilege and audit logged. Moderation access is not a reason to expose data in public API responses.
8. Exact DOB is not displayed to standard moderators. The moderation interface receives calculated age and age-eligibility outcome only.
9. Owner visibility changes must take effect across search, caches, shared links and photo delivery. Cache keys and invalidation must account for viewer and visibility context.
10. Never serialize persistence entities directly. Use viewer-specific response DTOs/projections.
11. Guest search and public profile detail are anonymous read-only capabilities. Require authentication for shortlist and interest actions. Messaging and contact exchange are not available in the MVP.

## 6. Implementation notes

- Persist profile-level preset and explicit section overrides using controlled section keys; avoid arbitrary client-defined field names.
- Persist a per-photo `publicPreviewEnabled` flag (or equivalent) separately from moderation status.
- Calculate age server-side from DOB; do not return DOB in public or ordinary registered-user DTOs.
- Store/return age-verification status separately from DOB. Restrict access to any exceptional DOB operation and audit it.
- Apply identical authorization to search cards, profile details, recommendations, shared links, exports and image URL issuance.

## 7. Out of scope for MVP

- Per-individual-field visibility controls.
- Public religion, community, family or lifestyle projections.
- Public employer, institution, income or detailed career information.
- Public access to original/full-resolution photos.
- Moderator access to exact DOB in the standard review interface.

