CREATE TABLE "local_mock_profile_drafts" (
    "id" VARCHAR(32) NOT NULL,
    "fields" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "local_mock_profile_drafts_pkey" PRIMARY KEY ("id")
);
