-- RR-434 · ADDITIVE ONLY: seven more job-board systems, the contact / reply / placement dates (Follow up, weekly summary),
-- and a CV file that belongs to an imported worker (deleted with the worker). Generated with `prisma migrate diff`.
-- (Several ADD VALUEs in one migration need PostgreSQL 12 or later; Neon runs 16+.)

-- AlterEnum
ALTER TYPE "Ats" ADD VALUE 'MANATAL';
ALTER TYPE "Ats" ADD VALUE 'RECRUITEE';
ALTER TYPE "Ats" ADD VALUE 'BREEZY';
ALTER TYPE "Ats" ADD VALUE 'PERSONIO';
ALTER TYPE "Ats" ADD VALUE 'BAMBOOHR';
ALTER TYPE "Ats" ADD VALUE 'TEAMTAILOR';
ALTER TYPE "Ats" ADD VALUE 'HIREHIVE';

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "contactedAt" TIMESTAMP(3),
ADD COLUMN     "placedAt" TIMESTAMP(3),
ADD COLUMN     "repliedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "contactedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "StoredFile" ADD COLUMN     "workerId" TEXT;

-- AlterTable
ALTER TABLE "Worker" ADD COLUMN     "contactedAt" TIMESTAMP(3),
ADD COLUMN     "placedAt" TIMESTAMP(3),
ADD COLUMN     "repliedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_workerId_key" ON "StoredFile"("workerId");

-- AddForeignKey
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

