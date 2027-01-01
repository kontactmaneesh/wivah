ALTER TYPE "SessionMethod" ADD VALUE 'PASSWORD';
ALTER TYPE "OtpPurpose" ADD VALUE 'ENROLLMENT';
ALTER TYPE "OtpPurpose" ADD VALUE 'EMAIL_CHANGE';
ALTER TYPE "PasswordAuthOperation" ADD VALUE 'ENROLL';
ALTER TYPE "PasswordAuthOperation" ADD VALUE 'RESET';

ALTER TABLE "email_deliveries" ALTER COLUMN "challengeId" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN "credentialVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "sessions" ADD COLUMN "credentialVersion" INTEGER NOT NULL DEFAULT 0;

CREATE TYPE "AuthenticationProofPurpose" AS ENUM ('SIGNUP', 'ENROLLMENT', 'RECOVERY', 'EMAIL_CHANGE');

CREATE TABLE "authentication_proofs" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "email" VARCHAR(320) NOT NULL,
    "purpose" "AuthenticationProofPurpose" NOT NULL,
    "verifierHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "authentication_proofs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "otp_verification_failures" (
    "id" UUID NOT NULL,
    "emailKey" CHAR(64) NOT NULL,
    "ipKey" CHAR(64) NOT NULL,
    "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "otp_verification_failures_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "authentication_proofs_verifierHash_key" ON "authentication_proofs"("verifierHash");
CREATE INDEX "authentication_proofs_email_purpose_expiresAt_idx" ON "authentication_proofs"("email", "purpose", "expiresAt");
CREATE INDEX "authentication_proofs_userId_purpose_expiresAt_idx" ON "authentication_proofs"("userId", "purpose", "expiresAt");
CREATE INDEX "otp_verification_failures_emailKey_attemptedAt_idx" ON "otp_verification_failures"("emailKey", "attemptedAt");
CREATE INDEX "otp_verification_failures_ipKey_attemptedAt_idx" ON "otp_verification_failures"("ipKey", "attemptedAt");

ALTER TABLE "authentication_proofs" ADD CONSTRAINT "authentication_proofs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
