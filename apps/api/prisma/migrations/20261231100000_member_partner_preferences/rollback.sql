-- Rehearsal only. Roll back before accepting new settings or profile edits.
DROP TABLE "profile_views", "partner_preferences";
ALTER TABLE "profile_revisions"
  DROP COLUMN "religion", DROP COLUMN "community", DROP COLUMN "motherTongues",
  DROP COLUMN "familyType", DROP COLUMN "familyValues", DROP COLUMN "dietPreference",
  DROP COLUMN "smoking", DROP COLUMN "alcohol";
