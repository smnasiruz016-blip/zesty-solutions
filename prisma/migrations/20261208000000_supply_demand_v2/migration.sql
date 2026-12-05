-- RR-435 · ADDITIVE ONLY: an opening counts the full reads of its board in a row that did not list it (closed at 2), a board
-- broken on 3 daily runs in a row is paused (kept, tried again weekly), and an index for closing openings unseen for 7 days.
-- Generated with `prisma migrate diff`.
-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "pausedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Opening" ADD COLUMN     "missedReads" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Opening_lastSeenAt_idx" ON "Opening"("lastSeenAt");

