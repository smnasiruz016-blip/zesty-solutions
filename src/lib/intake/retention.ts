// RR-432 · retention, run by the daily cron (src/app/api/cron/radar/route.ts). What the privacy notice promises, done:
//   - applications past expiresAt (6 months, or 12 with the talent pool) are deleted — the CV goes with the row (ON DELETE CASCADE);
//   - employer requests are deleted 2 years after the last contact;
//   - files that were uploaded but never sent with a form go after 24 hours; rate-limit counters after 2 days.
import { prisma } from "@/lib/prisma";
import { PENDING_HOURS } from "./uploads";

export type RetentionResult = { applications: number; requests: number; pendingUploads: number; rateRows: number };

export async function runRetention(now = new Date()): Promise<RetentionResult> {
  const twoYearsAgo = new Date(now);
  twoYearsAgo.setUTCFullYear(twoYearsAgo.getUTCFullYear() - 2);
  const [applications, requests, pendingUploads, rateRows] = await prisma.$transaction([
    prisma.application.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.talentRequest.deleteMany({ where: { lastContactAt: { lte: twoYearsAgo } } }),
    prisma.pendingUpload.deleteMany({ where: { createdAt: { lte: new Date(now.getTime() - PENDING_HOURS * 3_600_000) } } }),
    prisma.rateHit.deleteMany({ where: { createdAt: { lte: new Date(now.getTime() - 2 * 86_400_000) } } }),
  ]);
  return { applications: applications.count, requests: requests.count, pendingUploads: pendingUploads.count, rateRows: rateRows.count };
}
