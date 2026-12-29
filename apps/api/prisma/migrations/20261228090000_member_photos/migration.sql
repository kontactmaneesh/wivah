CREATE TABLE member_photos (
 id uuid PRIMARY KEY, "revisionId" uuid NOT NULL REFERENCES profile_revisions(id) ON DELETE CASCADE,
 processing text NOT NULL DEFAULT 'UPLOADING', moderation text, guest boolean NOT NULL DEFAULT false,
 position integer NOT NULL, attempts integer NOT NULL DEFAULT 0, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "reviewedAt" timestamp(3), reviewer uuid, reason text,
 CHECK (processing IN ('UPLOADING','PROCESSING','READY','FAILED','EXPIRED','REMOVED')),
 CHECK (moderation IS NULL OR (processing IN ('READY','REMOVED') AND moderation IN ('PENDING_REVIEW','APPROVED','REJECTED'))),
 CHECK (moderation <> 'REJECTED' OR length(trim(coalesce(reason,''))) > 0)
);
CREATE INDEX "member_photos_revisionId_moderation_position_idx" ON member_photos ("revisionId", moderation, position);
