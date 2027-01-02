INSERT INTO "notification_recovery_state" ("id", "startedAt")
VALUES (1, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
