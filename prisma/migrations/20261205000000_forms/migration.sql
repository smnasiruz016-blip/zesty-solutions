-- CreateEnum
CREATE TYPE "PipelineStatus" AS ENUM ('NEW', 'REVIEWED', 'SHORTLISTED', 'INTERVIEW', 'PLACED', 'NOT_SELECTED');

-- CreateEnum
CREATE TYPE "FileKind" AS ENUM ('PDF', 'DOC', 'DOCX', 'JPG', 'PNG');

-- CreateTable
CREATE TABLE "Application" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" "PipelineStatus" NOT NULL DEFAULT 'NEW',
    "notes" TEXT NOT NULL DEFAULT '',
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "location" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "experience" TEXT NOT NULL,
    "openTo" TEXT[],
    "expectedSalary" TEXT,
    "consentKeep" BOOLEAN NOT NULL,
    "talentPool" BOOLEAN NOT NULL DEFAULT false,
    "readFromCv" BOOLEAN NOT NULL DEFAULT false,
    "jobId" TEXT,
    "jobTitle" TEXT,
    "manageTokenHash" TEXT NOT NULL,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TalentRequest" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastContactAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "PipelineStatus" NOT NULL DEFAULT 'NEW',
    "notes" TEXT NOT NULL DEFAULT '',
    "companyName" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "workEmail" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "companyCountry" TEXT NOT NULL,
    "roles" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "headcount" TEXT NOT NULL,
    "workType" TEXT NOT NULL,
    "jobLocation" TEXT,
    "startDate" TEXT,
    "budget" TEXT,
    "budgetCurrency" TEXT,
    "jobDescription" TEXT,
    "heardFrom" TEXT,
    "consent" BOOLEAN NOT NULL,

    CONSTRAINT "TalentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" TEXT NOT NULL,
    "kind" "FileKind" NOT NULL,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applicationId" TEXT,
    "requestId" TEXT,

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingUpload" (
    "id" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "chunks" INTEGER NOT NULL DEFAULT 0,
    "size" INTEGER NOT NULL DEFAULT 0,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingUpload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateHit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateHit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Application_manageTokenHash_key" ON "Application"("manageTokenHash");

-- CreateIndex
CREATE INDEX "Application_status_idx" ON "Application"("status");

-- CreateIndex
CREATE INDEX "Application_category_idx" ON "Application"("category");

-- CreateIndex
CREATE INDEX "Application_expiresAt_idx" ON "Application"("expiresAt");

-- CreateIndex
CREATE INDEX "TalentRequest_status_idx" ON "TalentRequest"("status");

-- CreateIndex
CREATE INDEX "TalentRequest_category_idx" ON "TalentRequest"("category");

-- CreateIndex
CREATE INDEX "TalentRequest_lastContactAt_idx" ON "TalentRequest"("lastContactAt");

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_applicationId_key" ON "StoredFile"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_requestId_key" ON "StoredFile"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "PendingUpload_keyHash_key" ON "PendingUpload"("keyHash");

-- CreateIndex
CREATE INDEX "PendingUpload_createdAt_idx" ON "PendingUpload"("createdAt");

-- CreateIndex
CREATE INDEX "RateHit_createdAt_idx" ON "RateHit"("createdAt");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TalentRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

