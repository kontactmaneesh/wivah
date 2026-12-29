CREATE TYPE "InterestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

ALTER TABLE "profiles" ADD COLUMN "profileCode" VARCHAR(9);
DO $$
DECLARE
  profile_row RECORD;
  candidate TEXT;
BEGIN
  FOR profile_row IN SELECT "id" FROM "profiles" LOOP
    LOOP
      candidate := 'WV-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::text, '-', '') FROM 1 FOR 6));
      BEGIN
        UPDATE "profiles" SET "profileCode" = candidate WHERE "id" = profile_row."id";
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        -- Retry the vanishingly unlikely code collision.
      END;
    END LOOP;
  END LOOP;
END $$;
ALTER TABLE "profiles" ALTER COLUMN "profileCode" SET NOT NULL;
CREATE UNIQUE INDEX "profiles_profileCode_key" ON "profiles"("profileCode");

CREATE TABLE "interests" (
  "id" UUID NOT NULL,
  "senderProfileId" UUID NOT NULL,
  "recipientProfileId" UUID NOT NULL,
  "status" "InterestStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "withdrawnAt" TIMESTAMP(3),
  "respondedAt" TIMESTAMP(3),
  CONSTRAINT "interests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interests_senderProfileId_fkey" FOREIGN KEY ("senderProfileId") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "interests_recipientProfileId_fkey" FOREIGN KEY ("recipientProfileId") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "interests_distinct_profiles_check" CHECK ("senderProfileId" <> "recipientProfileId")
);
CREATE INDEX "interests_recipientProfileId_status_createdAt_idx" ON "interests"("recipientProfileId", "status", "createdAt");
CREATE INDEX "interests_senderProfileId_createdAt_idx" ON "interests"("senderProfileId", "createdAt");
CREATE INDEX "interests_senderProfileId_recipientProfileId_status_createdAt_idx" ON "interests"("senderProfileId", "recipientProfileId", "status", "createdAt");
CREATE UNIQUE INDEX "interests_active_pair_key" ON "interests" (LEAST("senderProfileId", "recipientProfileId"), GREATEST("senderProfileId", "recipientProfileId")) WHERE "status" IN ('PENDING', 'ACCEPTED');
