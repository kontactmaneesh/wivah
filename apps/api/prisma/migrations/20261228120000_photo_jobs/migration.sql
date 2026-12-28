CREATE TABLE photo_jobs (
  id uuid PRIMARY KEY,
  "jobKey" varchar(160) NOT NULL UNIQUE,
  kind varchar(32) NOT NULL CHECK (kind IN ('PROCESS_PHOTO','DELETE_SOURCE','EXPIRE_UPLOADS')),
  "photoId" uuid REFERENCES member_photos(id) ON DELETE CASCADE,
  status varchar(16) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','RUNNING','DONE','FAILED')),
  "attemptCount" integer NOT NULL DEFAULT 0 CHECK ("attemptCount" >= 0),
  "nextRunAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseExpiresAt" timestamp(3),
  "claimToken" uuid,
  "lastError" varchar(100),
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((status = 'RUNNING') = ("claimToken" IS NOT NULL AND "leaseExpiresAt" IS NOT NULL)),
  CHECK ((kind = 'EXPIRE_UPLOADS' AND "photoId" IS NULL) OR (kind <> 'EXPIRE_UPLOADS' AND "photoId" IS NOT NULL))
);
CREATE INDEX "photo_jobs_status_nextRunAt_idx" ON photo_jobs(status, "nextRunAt");
CREATE INDEX "photo_jobs_status_leaseExpiresAt_idx" ON photo_jobs(status, "leaseExpiresAt");
CREATE INDEX "photo_jobs_photoId_kind_idx" ON photo_jobs("photoId", kind);

INSERT INTO photo_jobs (id, "jobKey", kind, "photoId", "attemptCount")
SELECT gen_random_uuid(), 'process:' || id::text, 'PROCESS_PHOTO', id, attempts
FROM member_photos WHERE processing = 'PROCESSING'
ON CONFLICT ("jobKey") DO NOTHING;
INSERT INTO photo_jobs (id, "jobKey", kind, "photoId")
SELECT gen_random_uuid(), 'delete-source:' || id::text, 'DELETE_SOURCE', id
FROM member_photos WHERE processing = 'EXPIRED'
ON CONFLICT ("jobKey") DO NOTHING;
INSERT INTO photo_jobs (id, "jobKey", kind, "nextRunAt")
VALUES (gen_random_uuid(), 'expire-uploads', 'EXPIRE_UPLOADS', CURRENT_TIMESTAMP)
ON CONFLICT ("jobKey") DO NOTHING;
