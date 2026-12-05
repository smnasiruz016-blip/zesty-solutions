// RR-432 · retention, run by the daily cron (src/app/api/cron/radar/route.ts). What the privacy notice promises, done:
//   - applications past expiresAt (6 months, or 12 with the talent pool) are deleted — the CV goes with the row (ON DELETE CASCADE);
//   - employer requests are deleted 2 years after the last contact;
//   - files that were uploaded but never sent with a form go after 24 hours; rate-limit counters after 2 days.
// RR-433 · workers added by hand or from Hacker News follow the same 6-month rule (expiresAt). And (owner, 5 Dec 2026, UK ICO /
// GDPR Art. 14 — people must be told within one month): a Hacker News worker still "new" (never marked contacted) 30 days
// after being added is deleted. The Hacker News "already read" marks (hashes of post ids) go after 6 months.
import { prisma } from "@/lib/prisma";
import { HN_UNCONTACTED_DAYS, SIX_MONTHS_MS } from "@/lib/supply/workers";
import { PENDING_HOURS } from "./uploads";

export type RetentionResult = { applications: number; requests: number; pendingUploads: number; rateRows: number; workers: number; hnUncontacted: number; hnSeen: number };

export async function runRetention(now = new Date()): Promise<RetentionResult> {
  const twoYearsAgo = new Date(now);
  twoYearsAgo.setUTCFullYear(twoYearsAgo.getUTCFullYear() - 2);
  const [applications, requests, pendingUploads, rateRows, workers, hnUncontacted, hnSeen] = await prisma.$transaction([
    prisma.application.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.talentRequest.deleteMany({ where: { lastContactAt: { lte: twoYearsAgo } } }),
    prisma.pendingUpload.deleteMany({ where: { createdAt: { lte: new Date(now.getTime() - PENDING_HOURS * 3_600_000) } } }),
    prisma.rateHit.deleteMany({ where: { createdAt: { lte: new Date(now.getTime() - 2 * 86_400_000) } } }),
    prisma.worker.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.worker.deleteMany({ where: { source: "HACKER_NEWS", status: "NEW", createdAt: { lte: new Date(now.getTime() - HN_UNCONTACTED_DAYS * 86_400_000) } } }),
    prisma.hnSeen.deleteMany({ where: { createdAt: { lte: new Date(now.getTime() - SIX_MONTHS_MS) } } }),
  ]);
  return { applications: applications.count, requests: requests.count, pendingUploads: pendingUploads.count, rateRows: rateRows.count, workers: workers.count, hnUncontacted: hnUncontacted.count, hnSeen: hnSeen.count };
}
