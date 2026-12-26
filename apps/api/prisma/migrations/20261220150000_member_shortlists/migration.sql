CREATE TABLE "shortlists" (
  "userId" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shortlists_pkey" PRIMARY KEY ("userId", "profileId")
);

CREATE INDEX "shortlists_userId_createdAt_idx" ON "shortlists"("userId", "createdAt");

ALTER TABLE "shortlists" ADD CONSTRAINT "shortlists_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shortlists" ADD CONSTRAINT "shortlists_profileId_fkey"
  FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
