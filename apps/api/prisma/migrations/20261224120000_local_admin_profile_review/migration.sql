ALTER TYPE "SessionMethod" ADD VALUE 'ADMIN_PASSWORD_PILOT';
ALTER TYPE "PasswordAuthOperation" ADD VALUE 'ADMIN_LOGIN';

CREATE TYPE "AdminProfileDecisionType" AS ENUM ('APPROVED', 'CHANGES_REQUESTED', 'REJECTED');

CREATE TABLE "admin_profile_decisions" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "decision" "AdminProfileDecisionType" NOT NULL,
    "reason" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_profile_decisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "admin_profile_decisions_profileId_createdAt_idx" ON "admin_profile_decisions"("profileId", "createdAt");
CREATE INDEX "admin_profile_decisions_actorUserId_createdAt_idx" ON "admin_profile_decisions"("actorUserId", "createdAt");
CREATE INDEX "admin_profile_decisions_decision_createdAt_idx" ON "admin_profile_decisions"("decision", "createdAt");

ALTER TABLE "admin_profile_decisions" ADD CONSTRAINT "admin_profile_decisions_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admin_profile_decisions" ADD CONSTRAINT "admin_profile_decisions_profileId_revisionId_fkey"
    FOREIGN KEY ("profileId", "revisionId") REFERENCES "profile_revisions"("profileId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admin_profile_decisions" ADD CONSTRAINT "admin_profile_decisions_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
