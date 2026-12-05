-- RR-433 · workers (supply side). Additive only: two enums, two tables, one column with a default.

-- CreateEnum
CREATE TYPE "WorkerSource" AS ENUM ('MANUAL', 'HACKER_NEWS');

-- CreateEnum
CREATE TYPE "WorkerStatus" AS ENUM ('NEW', 'CONTACTED', 'REPLIED', 'SHORTLISTED', 'PLACED', 'NOT_INTERESTED');

-- AlterTable
ALTER TABLE "Application" ADD COLUMN "outreach" "WorkerStatus" NOT NULL DEFAULT 'NEW';

-- CreateTable
CREATE TABLE "Worker" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "source" "WorkerSource" NOT NULL,
    "status" "WorkerStatus" NOT NULL DEFAULT 'NEW',
    "notes" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "location" TEXT,
    "country" TEXT,
    "category" TEXT NOT NULL,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "experience" TEXT,
    "openTo" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "remote" BOOLEAN,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "contactLink" TEXT,
    "hnItemId" INTEGER,
    "hnMonth" TEXT,
    "postUrl" TEXT,

    CONSTRAINT "Worker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HnSeen" (
    "idHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HnSeen_pkey" PRIMARY KEY ("idHash")
);

-- CreateIndex
CREATE UNIQUE INDEX "Worker_hnItemId_key" ON "Worker"("hnItemId");

-- CreateIndex
CREATE INDEX "Worker_status_idx" ON "Worker"("status");

-- CreateIndex
CREATE INDEX "Worker_category_idx" ON "Worker"("category");

-- CreateIndex
CREATE INDEX "Worker_expiresAt_idx" ON "Worker"("expiresAt");

-- CreateIndex
CREATE INDEX "HnSeen_createdAt_idx" ON "HnSeen"("createdAt");
