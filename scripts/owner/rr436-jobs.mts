// RR-436 point 10 · the plan for publishing Saniha's 11 jobs (owner + Saniha decisions, 8 Dec 2026), as pure functions
// (tests/unit/rr436.test.mts) and the one publishing step (publishOne), which asks the publish rule first.
//   - still open, no closing date given → each closes 30 days after it is published (Saniha extends it in admin if still open);
//   - employer shown: #1, #2, #10, #11 → "Zesty's client"; #3–#9 (Zesty's own hiring) → "The Zesty Solutions";
//   - each job keeps its own requirements and how-to-apply text from the jobs file ("as #4" / "as #7" are written out);
//   - pay is shown only where the post stated one (#11: $15–30/hour).
import type { PrismaClient } from "@prisma/client";
import { CLIENT_EMPLOYER, CLIENT_HOW_TO_APPLY, publishProblem } from "../../src/lib/job-publish.ts";
import { sourceRef, type JobRow } from "./owner-loads.mts";

export const CLIENT = CLIENT_EMPLOYER;
export const ZESTY = "The Zesty Solutions";
export const CLIENT_ROWS = new Set([1, 2, 10, 11]);
export const OPEN_DAYS = 30;

export type JobPlan = { n: number; title: string; employer: string; description: string; pay: string };

/** "as #4" → row 4's own text (followed to the end) */
export function howToApplyOf(rows: JobRow[], n: number, seen: Set<number> = new Set()): string {
  const r = rows.find((x) => x.n === n);
  if (!r) throw new Error(`job #${n} is not in the file`);
  const m = r.howToApply.trim().match(/^as #(\d+)$/i);
  if (!m) return r.howToApply.trim();
  if (seen.has(n)) throw new Error(`job #${n}: "as #…" goes round in a circle`);
  return howToApplyOf(rows, Number(m[1]), new Set([...seen, n]));
}

/** the requirements cell without the pay sentence, and the pay the post stated (or "") */
export function splitPay(requirements: string): { requirements: string; pay: string } {
  const m = requirements.match(/^(.*?)[.;\s]*Pay stated in the post:\s*(.+?)\s*\.?$/i);
  return m ? { requirements: m[1].trim(), pay: m[2].trim() } : { requirements: requirements.trim(), pay: "" };
}

export function planJob(rows: JobRow[], r: JobRow, sourceTag: string): JobPlan {
  const { requirements, pay } = splitPay(r.requirements);
  const lines = [`Key requirements: ${requirements}`];
  if (pay) lines.push(`Pay: ${pay}`);
  // RR-436 fix (owner, 8 Dec 2026): a client's job sends candidates to Zesty — never the client's email, website or lnkd.in link
  const client = CLIENT_ROWS.has(r.n);
  lines.push(`How to apply: ${client ? CLIENT_HOW_TO_APPLY : howToApplyOf(rows, r.n)}`, sourceRef(sourceTag, r.n));
  return { n: r.n, title: r.title, employer: client ? CLIENT : ZESTY, description: lines.join("\n"), pay };
}

/** the closing date: the publish day (UTC) + 30 days, at 00:00 UTC — the job stays public through that whole day */
export function closingDateFor(now: Date): Date {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + OPEN_DAYS);
  return d;
}

/**
 * THE publishing step of this script. It asks the publish rule (src/lib/job-publish.ts) first and saves nothing when the rule
 * answers with a problem; scripts/gates/publish-gate.mts checks this order. The employer confirmed each job to Saniha
 * (owner + Saniha decision, 8 Dec 2026: "the 11 draft jobs are still open").
 */
export async function publishOne(db: PrismaClient, id: string, plan: JobPlan, location: string, now: Date): Promise<string | null> {
  const closingDate = closingDateFor(now);
  const problem = publishProblem({ title: plan.title, location, closingDate, employer: plan.employer, description: plan.description }, true, now);
  if (problem) return problem;
  await db.job.update({ where: { id }, data: { employer: plan.employer, description: plan.description, closingDate, confirmedAt: now, publishedAt: now, status: "PUBLISHED" } });
  return null;
}
