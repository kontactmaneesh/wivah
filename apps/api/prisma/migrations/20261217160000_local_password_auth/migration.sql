BEGIN;

DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM "users" WHERE "email" IS NOT NULL
        GROUP BY lower(btrim("email")) HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Resolve normalized email collisions before enabling password signup';
    END IF;
END $$;

CREATE TYPE "SessionMethod" AS ENUM ('EMAIL_OTP', 'PASSWORD_PILOT');
CREATE TYPE "PasswordAuthOperation" AS ENUM ('REGISTER', 'LOGIN');

ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL,
    ADD COLUMN "mobileNumber" VARCHAR(16),
    ADD COLUMN "mobileVerifiedAt" TIMESTAMP(3),
    ADD COLUMN "passwordHash" VARCHAR(255),
    ADD CONSTRAINT "users_contact_required" CHECK ("email" IS NOT NULL OR "mobileNumber" IS NOT NULL);

CREATE UNIQUE INDEX "users_mobileNumber_key" ON "users"("mobileNumber");
-- Legacy rows retain their stored email. This also reserves case-equivalent values.
CREATE UNIQUE INDEX "users_normalized_email_key" ON "users" (lower(btrim("email")));

ALTER TABLE "sessions" ADD COLUMN "method" "SessionMethod" NOT NULL DEFAULT 'EMAIL_OTP';

CREATE TABLE "password_auth_attempts" (
    "id" BIGSERIAL NOT NULL,
    "operation" "PasswordAuthOperation" NOT NULL,
    "identifierKey" CHAR(64) NOT NULL,
    "ipKey" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "password_auth_attempts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "password_auth_attempts_operation_identifierKey_createdAt_idx"
    ON "password_auth_attempts"("operation", "identifierKey", "createdAt");
CREATE INDEX "password_auth_attempts_operation_ipKey_createdAt_idx"
    ON "password_auth_attempts"("operation", "ipKey", "createdAt");
CREATE INDEX "password_auth_attempts_createdAt_idx" ON "password_auth_attempts"("createdAt");

COMMIT;
