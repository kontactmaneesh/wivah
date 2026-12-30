ALTER TABLE "partner_preferences"
  ADD COLUMN "lookingFor" TEXT,
  ADD COLUMN "lookingForConfirmedAt" TIMESTAMP(3);

ALTER TABLE "partner_preferences"
  ADD CONSTRAINT "partner_preferences_lookingFor_check"
  CHECK ("lookingFor" IS NULL OR "lookingFor" IN ('BRIDE', 'GROOM'));
