-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('REGISTRATION', 'LOGIN', 'RECOVERY');

-- CreateEnum
CREATE TYPE "OtpChallengeStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'REVOKED', 'LOCKED');

-- CreateEnum
CREATE TYPE "EmailProvider" AS ENUM ('RESEND');

-- CreateEnum
CREATE TYPE "EmailDeliveryStatus" AS ENUM ('QUEUED', 'ACCEPTED', 'DELIVERED', 'BOUNCED', 'FAILED', 'UNKNOWN');

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "email" VARCHAR(320) NOT NULL,
    "purpose" "OtpPurpose" NOT NULL,
    "status" "OtpChallengeStatus" NOT NULL DEFAULT 'ACTIVE',
    "verifierHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "requestIp" VARCHAR(45),
    "consumedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_deliveries" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "provider" "EmailProvider" NOT NULL DEFAULT 'RESEND',
    "status" "EmailDeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "providerMessageId" VARCHAR(255),
    "encryptedPayload" BYTEA,
    "payloadKeyVersion" INTEGER,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3),
    "lastErrorCategory" VARCHAR(100),
    "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "bouncedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_webhook_events" (
    "id" UUID NOT NULL,
    "provider" "EmailProvider" NOT NULL DEFAULT 'RESEND',
    "providerEventId" VARCHAR(255) NOT NULL,
    "deliveryId" UUID,
    "providerMessageId" VARCHAR(255),
    "eventType" VARCHAR(64) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "email_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "otp_challenges_email_createdAt_idx" ON "otp_challenges"("email", "createdAt");

-- CreateIndex
CREATE INDEX "otp_challenges_requestIp_createdAt_idx" ON "otp_challenges"("requestIp", "createdAt");

-- CreateIndex
CREATE INDEX "otp_challenges_userId_createdAt_idx" ON "otp_challenges"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "otp_challenges_status_expiresAt_idx" ON "otp_challenges"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "email_deliveries_challengeId_key" ON "email_deliveries"("challengeId");

-- CreateIndex
CREATE UNIQUE INDEX "email_deliveries_idempotencyKey_key" ON "email_deliveries"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "email_deliveries_providerMessageId_key" ON "email_deliveries"("providerMessageId");

-- CreateIndex
CREATE INDEX "email_deliveries_status_nextAttemptAt_idx" ON "email_deliveries"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "email_deliveries_createdAt_idx" ON "email_deliveries"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "email_webhook_events_providerEventId_key" ON "email_webhook_events"("providerEventId");

-- CreateIndex
CREATE INDEX "email_webhook_events_deliveryId_receivedAt_idx" ON "email_webhook_events"("deliveryId", "receivedAt");

-- CreateIndex
CREATE INDEX "email_webhook_events_providerMessageId_idx" ON "email_webhook_events"("providerMessageId");

-- AddForeignKey
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_deliveries" ADD CONSTRAINT "email_deliveries_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "otp_challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_webhook_events" ADD CONSTRAINT "email_webhook_events_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "email_deliveries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
