CREATE TABLE "email_outbox_sweep_state" (
    "id" VARCHAR(32) NOT NULL DEFAULT 'primary',
    "lastStartedAt" TIMESTAMP(3),
    "lastCompletedAt" TIMESTAMP(3),
    "lastClaimedCount" INTEGER NOT NULL DEFAULT 0,
    "lastQueuedCount" INTEGER NOT NULL DEFAULT 0,
    "oldestDueAgeSeconds" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "email_outbox_sweep_state_pkey" PRIMARY KEY ("id")
);
