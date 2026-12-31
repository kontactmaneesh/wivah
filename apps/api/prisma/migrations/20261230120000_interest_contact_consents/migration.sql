CREATE TABLE "interest_contact_consents" (
  "interestId" UUID NOT NULL,
  "participantProfileId" UUID NOT NULL,
  "policyVersion" VARCHAR(32) NOT NULL DEFAULT 'contact-sharing-v1',
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "interest_contact_consents_pkey" PRIMARY KEY ("interestId", "participantProfileId"),
  CONSTRAINT "interest_contact_consents_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "interests"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "interest_contact_consents_participantProfileId_fkey" FOREIGN KEY ("participantProfileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "interest_contact_consents_participantProfileId_grantedAt_idx"
  ON "interest_contact_consents"("participantProfileId", "grantedAt");

CREATE FUNCTION check_interest_contact_consent_participant() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "interests"
    WHERE "id" = NEW."interestId"
      AND NEW."participantProfileId" IN ("senderProfileId", "recipientProfileId")
  ) THEN
    RAISE EXCEPTION 'Contact consent participant must belong to the interest';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "interest_contact_consent_participant_check"
  BEFORE INSERT OR UPDATE ON "interest_contact_consents"
  FOR EACH ROW EXECUTE FUNCTION check_interest_contact_consent_participant();
