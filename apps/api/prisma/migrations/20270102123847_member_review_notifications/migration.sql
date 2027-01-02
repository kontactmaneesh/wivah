-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('PROFILE_APPROVED', 'PROFILE_CHANGES_REQUESTED', 'PROFILE_REJECTED', 'PROFILE_RESUBMITTED');

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "recipientId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "sourceKey" VARCHAR(100) NOT NULL,
    "profileId" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_recovery_state" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_recovery_state_pkey" PRIMARY KEY ("id")
);

INSERT INTO "notification_recovery_state" ("id", "startedAt") VALUES (1, CURRENT_TIMESTAMP);

-- CreateIndex
CREATE INDEX "notifications_recipientId_occurredAt_id_idx" ON "notifications"("recipientId", "occurredAt", "id");

-- CreateIndex
CREATE INDEX "notifications_recipientId_readAt_occurredAt_id_idx" ON "notifications"("recipientId", "readAt", "occurredAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_recipientId_type_sourceKey_key" ON "notifications"("recipientId", "type", "sourceKey");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
