# Wivah Photo Operations — MVP Specification

**Specification:** v1.0  
**Status:** Approved MVP baseline  
**Scope:** Photo upload, processing, manual moderation and incomplete-upload cleanup.

## 1. MVP principles

Keep photo operations secure, low-cost and manageable within the existing NestJS modular monolith and the single `ADMIN` role. Use private Cloudflare R2 storage, PostgreSQL metadata and the existing PostgreSQL-backed job/outbox mechanism. Do not introduce a dedicated queue platform or AI moderation service for MVP.

## 2. Upload constraints

- Formats: JPEG, PNG and WebP.
- Maximum file size: 5 MB per photo.
- Maximum photos: 10 per profile.
- Validate actual file content, not only the extension or browser MIME type.
- Generate object keys server-side; never accept arbitrary client object keys.
- Keep the R2 bucket private and use short-lived signed upload/read URLs.
- Associate each photo with the relevant profile revision.
- The user may reorder photos; at most one approved photo is primary for a published revision.

## 3. Processing and moderation states

Keep processing and moderation as separate fields.

### Processing status

| State | Meaning |
|---|---|
| `UPLOADING` | Upload authorization issued; upload not yet confirmed. |
| `PROCESSING` | Upload confirmed; server validation and image derivative generation are in progress. |
| `READY` | Validation succeeded and display derivative/thumbnail are available. |
| `FAILED` | Processing failed after up to three attempts; user may retry by uploading again. |
| `EXPIRED` | Upload was not completed within 24 hours; cleanup is pending or completed. |

### Moderation status

| State | Meaning |
|---|---|
| `PENDING_REVIEW` | Processing succeeded; waiting for Admin review. |
| `APPROVED` | Admin approved the photo. |
| `REJECTED` | Admin rejected the photo and supplied a reason. |
| `REMOVED` | Owner or Admin removed the photo; it is no longer deliverable. |

A photo enters `PENDING_REVIEW` only after processing reaches `READY`. Only `READY` photos can be approved. A rejected photo is not re-reviewed in place; the owner uploads a replacement. A removed photo is immediately unavailable to ordinary viewers.

## 4. Processing flow

1. Owner requests an upload URL; backend checks profile access, count and file-size constraints.
2. Backend creates a photo record in `UPLOADING` and issues a short-lived signed URL for a server-generated R2 object key.
3. Browser uploads directly to private R2.
4. Owner confirms upload; backend verifies object existence, size, content type/content signature and association.
5. Backend marks the photo `PROCESSING` and enqueues an idempotent processing job.
6. Processing validates the image and generates a resized display image and thumbnail. No advanced enhancement or AI classification is required.
7. On success, mark processing `READY` and moderation `PENDING_REVIEW`. On failure, retry up to three attempts; after the final failure mark `FAILED` and let the owner retry with a new upload.
8. Admin reviews the processed image and approves or rejects it with a reason for rejection.

## 5. MVP Admin moderation checklist

Admin checks that: 

1. The image is a genuine profile photograph and appears relevant to the profile.
2. The person is reasonably identifiable.
3. The image does not contain nudity or explicit/inappropriate content.
4. The image does not contain hateful or clearly offensive content.
5. The image does not appear to impersonate another person or be materially misleading.
6. The image does not expose private information such as a phone number or home address.

Admin actions are limited to **Approve** or **Reject with reason** for MVP. Record reviewer, decision, timestamp and rejection reason in the moderation/audit history. Admins cannot approve their own photos. Suspected illegal or urgent safety content should be handled under the platform's applicable safety/legal procedure; this specification does not define that separate procedure.

## 6. Visibility and profile publication

- Approval and owner consent to public preview are separate.
- An approved photo is deliverable only when profile access and privacy rules permit it.
- Public preview requires both `APPROVED` and explicit per-photo owner opt-in.
- Originals remain in private storage; deliver only an authorised derived image through a short-lived URL.
- A profile needs at least one approved photo on its published revision before it can become publicly discoverable. This does not require public-preview consent for that photo.
- Pending, rejected, removed, failed and unapproved-revision photos are not delivered to ordinary viewers.

## 7. Incomplete-upload cleanup

- An upload not completed within **24 hours** of upload initiation is marked `EXPIRED`.
- Run one scheduled cleanup job daily using the existing PostgreSQL-backed job/outbox mechanism.
- Delete the corresponding incomplete R2 object, if present, and update the database record.
- Cleanup must be idempotent and retryable; a missing R2 object is treated as already cleaned.
- Log cleanup outcome and operational errors without logging signed URLs or sensitive image data.

This 24-hour rule applies only to incomplete uploads. It does not define retention for approved/rejected photos, account deletion, audit logs, sessions or backups. The broader retention/deletion workstream remains deferred.

## 8. Explicitly out of MVP scope

- AI/automated image moderation or facial recognition.
- Duplicate-face detection, identity verification or image enhancement.
- Watermarking.
- Multi-level admin approvals or a dedicated moderation team.
- Appeals workflow, advanced reporting and moderation analytics.
- A separate queue infrastructure such as Redis/BullMQ solely for photo jobs.

## 9. Acceptance criteria

- Invalid format, oversized file and over-limit uploads are rejected server-side.
- Client cannot choose object keys or set processing/moderation states.
- Photo remains private until processing and moderation are complete and access rules permit delivery.
- Admin can approve or reject with a reason; action is auditable.
- Rejected photos are not served; owner can upload a replacement.
- Public preview requires per-photo opt-in in addition to approval.
- A profile without an approved photo cannot become publicly discoverable.
- Incomplete uploads expire after 24 hours and the daily cleanup job safely retries.

## 10. Change history

| Version | Date | Change | Status |
|---|---|---|---|
| 1.0 | 2026-12-13 | Established the simplified MVP photo upload, processing, manual moderation and incomplete-upload cleanup baseline. | Approved |
