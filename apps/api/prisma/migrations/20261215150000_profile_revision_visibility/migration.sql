-- CreateEnum
CREATE TYPE "ProfileStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProfileRevisionStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED');

-- CreateEnum
CREATE TYPE "ProfileVisibility" AS ENUM ('PUBLIC', 'REGISTERED_USERS', 'PRIVATE');

-- CreateEnum
CREATE TYPE "ProfileSectionKey" AS ENUM ('BASIC_INFORMATION', 'RELIGION_COMMUNITY', 'LOCATION', 'EDUCATION', 'CAREER', 'FAMILY_DETAILS', 'LIFESTYLE', 'PARTNER_PREFERENCES', 'ABOUT_ME', 'PHOTOS');

-- CreateEnum
CREATE TYPE "ProfileGender" AS ENUM ('WOMAN', 'MAN', 'NON_BINARY', 'SELF_DESCRIBED', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "MaritalStatus" AS ENUM ('NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'SEPARATED', 'OTHER');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "status" "ProfileStatus" NOT NULL DEFAULT 'DRAFT',
    "visibility" "ProfileVisibility" NOT NULL DEFAULT 'PRIVATE',
    "publishedRevisionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_revisions" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "status" "ProfileRevisionStatus" NOT NULL DEFAULT 'DRAFT',
    "displayName" VARCHAR(80),
    "gender" "ProfileGender",
    "genderDescription" VARCHAR(100),
    "dateOfBirth" DATE,
    "heightCm" INTEGER,
    "maritalStatus" "MaritalStatus",
    "maritalStatusDetails" VARCHAR(100),
    "headline" VARCHAR(120),
    "aboutMe" VARCHAR(1000),
    "countryCode" CHAR(2),
    "state" VARCHAR(100),
    "city" VARCHAR(100),
    "highestQualification" VARCHAR(150),
    "profession" VARCHAR(120),
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_section_visibilities" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "section" "ProfileSectionKey" NOT NULL,
    "visibility" "ProfileVisibility" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_section_visibilities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_publishedRevisionId_key" ON "profiles"("publishedRevisionId");

-- CreateIndex
CREATE INDEX "profiles_createdByUserId_idx" ON "profiles"("createdByUserId");

-- CreateIndex
CREATE INDEX "profiles_status_visibility_idx" ON "profiles"("status", "visibility");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_id_publishedRevisionId_key" ON "profiles"("id", "publishedRevisionId");

-- CreateIndex
CREATE INDEX "profile_revisions_profileId_status_idx" ON "profile_revisions"("profileId", "status");

-- CreateIndex
CREATE INDEX "profile_revisions_status_submittedAt_idx" ON "profile_revisions"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "profile_revisions_gender_city_idx" ON "profile_revisions"("gender", "city");

-- CreateIndex
CREATE INDEX "profile_revisions_dateOfBirth_idx" ON "profile_revisions"("dateOfBirth");

-- CreateIndex
CREATE INDEX "profile_revisions_profession_idx" ON "profile_revisions"("profession");

-- CreateIndex
CREATE INDEX "profile_revisions_highestQualification_idx" ON "profile_revisions"("highestQualification");

-- CreateIndex
CREATE UNIQUE INDEX "profile_revisions_profileId_revisionNumber_key" ON "profile_revisions"("profileId", "revisionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "profile_revisions_profileId_id_key" ON "profile_revisions"("profileId", "id");

-- CreateIndex
CREATE INDEX "profile_section_visibilities_profileId_visibility_idx" ON "profile_section_visibilities"("profileId", "visibility");

-- CreateIndex
CREATE UNIQUE INDEX "profile_section_visibilities_profileId_section_key" ON "profile_section_visibilities"("profileId", "section");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_publishedRevisionId_fkey" FOREIGN KEY ("id", "publishedRevisionId") REFERENCES "profile_revisions"("profileId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "profile_revisions" ADD CONSTRAINT "profile_revisions_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_section_visibilities" ADD CONSTRAINT "profile_section_visibilities_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

