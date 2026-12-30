ALTER TABLE "partner_preferences"
  DROP CONSTRAINT "partner_preferences_lookingFor_check",
  DROP COLUMN "lookingForConfirmedAt",
  DROP COLUMN "lookingFor";
