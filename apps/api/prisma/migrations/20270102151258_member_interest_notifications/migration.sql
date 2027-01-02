-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'INTEREST_RECEIVED';
ALTER TYPE "NotificationType" ADD VALUE 'INTEREST_ACCEPTED';

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "interestId" UUID,
ALTER COLUMN "profileId" DROP NOT NULL,
ALTER COLUMN "revisionId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "interest_notification_recovery_state" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interest_notification_recovery_state_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_recipientId_interestId_idx" ON "notifications"("recipientId", "interestId");

-- CreateIndex
CREATE INDEX "interests_senderProfileId_status_respondedAt_idx" ON "interests"("senderProfileId", "status", "respondedAt");

-- Create activation boundary
INSERT INTO "interest_notification_recovery_state" ("id", "startedAt")
VALUES (1, CURRENT_TIMESTAMP);

-- Enforce review and interest target shapes while retaining generic interest history after deletion.
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_target_shape_check" CHECK (
    ("type"::text IN ('PROFILE_APPROVED', 'PROFILE_CHANGES_REQUESTED', 'PROFILE_REJECTED', 'PROFILE_RESUBMITTED')
      AND "profileId" IS NOT NULL AND "revisionId" IS NOT NULL AND "interestId" IS NULL)
    OR
    ("type"::text IN ('INTEREST_RECEIVED', 'INTEREST_ACCEPTED')
      AND "profileId" IS NOT NULL AND "revisionId" IS NULL)
);

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "interests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

