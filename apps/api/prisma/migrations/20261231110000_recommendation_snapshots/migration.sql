CREATE TABLE "recommendation_generations" (
    "id" VARCHAR(16) NOT NULL,
    "generation" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recommendation_generations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "recommendation_snapshots" (
    "viewerProfileId" UUID NOT NULL,
    "preferenceVersion" INTEGER NOT NULL,
    "publishedRevisionId" UUID NOT NULL,
    "dataGeneration" INTEGER NOT NULL,
    "results" JSONB NOT NULL,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "recommendation_snapshots_pkey" PRIMARY KEY ("viewerProfileId")
);

CREATE INDEX "recommendation_snapshots_expiresAt_idx" ON "recommendation_snapshots"("expiresAt");
ALTER TABLE "recommendation_snapshots" ADD CONSTRAINT "recommendation_snapshots_viewerProfileId_fkey"
  FOREIGN KEY ("viewerProfileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "recommendation_refresh_state" (
    "id" VARCHAR(16) NOT NULL,
    "nextRunAt" TIMESTAMP(3) NOT NULL,
    "leaseUntil" TIMESTAMP(3),
    "lastStartedAt" TIMESTAMP(3),
    "lastCompletedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" VARCHAR(80),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recommendation_refresh_state_pkey" PRIMARY KEY ("id")
);

INSERT INTO "recommendation_generations" ("id", "generation") VALUES ('all', 1);
INSERT INTO "recommendation_refresh_state" ("id", "nextRunAt") VALUES ('all', CURRENT_TIMESTAMP);
