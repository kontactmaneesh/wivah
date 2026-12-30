ALTER TABLE "profile_revisions"
  ADD COLUMN "religion" VARCHAR(100),
  ADD COLUMN "community" VARCHAR(100),
  ADD COLUMN "motherTongues" JSONB,
  ADD COLUMN "familyType" VARCHAR(40),
  ADD COLUMN "familyValues" VARCHAR(40),
  ADD COLUMN "dietPreference" VARCHAR(40),
  ADD COLUMN "smoking" VARCHAR(40),
  ADD COLUMN "alcohol" VARCHAR(40);

CREATE TABLE "partner_preferences" (
  "profileId" UUID NOT NULL,
  "importedBounds" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "values" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "modes" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "partner_preferences_pkey" PRIMARY KEY ("profileId"),
  CONSTRAINT "partner_preferences_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "profile_views" (
  "viewerProfileId" UUID NOT NULL,
  "subjectProfileId" UUID NOT NULL,
  "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "profile_views_pkey" PRIMARY KEY ("viewerProfileId", "subjectProfileId"),
  CONSTRAINT "profile_views_viewerProfileId_fkey"
    FOREIGN KEY ("viewerProfileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "profile_views_subjectProfileId_fkey"
    FOREIGN KEY ("subjectProfileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "profile_views_distinct_profiles_check" CHECK ("viewerProfileId" <> "subjectProfileId")
);

CREATE INDEX "profile_views_subjectProfileId_viewedAt_idx" ON "profile_views"("subjectProfileId", "viewedAt");
CREATE INDEX "profile_views_viewedAt_idx" ON "profile_views"("viewedAt");

-- Preserve existing optional bounds as owner data without assigning an active mode.
INSERT INTO "partner_preferences" ("profileId", "values", "modes", "updatedAt", "importedBounds")
SELECT p."id",
       jsonb_strip_nulls(jsonb_build_object(
         'height', jsonb_build_object('min', r."preferredHeightMinCm",
         'max', r."preferredHeightMaxCm")
       )),
       '{}'::jsonb,
       CURRENT_TIMESTAMP, true
FROM "profiles" p
JOIN LATERAL (
  SELECT "preferredHeightMinCm", "preferredHeightMaxCm"
  FROM "profile_revisions"
  WHERE "profileId" = p."id"
  ORDER BY "revisionNumber" DESC
  LIMIT 1
) r ON r."preferredHeightMinCm" IS NOT NULL OR r."preferredHeightMaxCm" IS NOT NULL;
