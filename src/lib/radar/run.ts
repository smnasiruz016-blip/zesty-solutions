// The daily fetch (spec §4.2–4.3, §4.6). One run reads each due company's board ONCE, then records:
//   - new openings (first seen), openings still there (last seen), openings gone from the board (closed on);
//   - the company's health line: OK, EMPTY or BROKEN, with the reason. A broken fetch never closes openings and never
//     reads as "0 jobs"; the company backs off (next try after 1, 3, then 7 days; a 429's Retry-After is honoured).
// Runs do not overlap, and a manual "Fetch now" is refused within 10 minutes of the last run (polite to the boards).
import type { Company, FetchTrigger, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { fetchBoard } from "./adapters";
import { safeSummary } from "./summary";
import type { AdapterOptions, BoardResult } from "./types";

export const RUN_BUDGET_MS = 240_000; // stop starting new companies after 4 minutes (the function limit is higher)
export const CONCURRENCY = 3;
export const MANUAL_COOLDOWN_MS = 10 * 60_000;
export const STALE_RUN_MS = 15 * 60_000;
const DAY = 86_400_000;

/** days to wait before the next try, after n consecutive failures */
export function backoffDays(failures: number): number {
  if (failures <= 1) return 0; // the next daily run tries again
  if (failures === 2) return 1;
  if (failures === 3) return 3;
  return 7;
}

export type CompanyOutcome = { companyId: string; name: string; health: "OK" | "EMPTY" | "BROKEN"; detail: string; jobs: number; newOpenings: number; closed: number };

/** Store one board answer for one company. Exported for the tests (they pass a recorded answer instead of the network). */
export async function applyBoardResult(company: Pick<Company, "id" | "name" | "consecutiveFailures" | "baselineDoneAt">, r: BoardResult, now = new Date()): Promise<CompanyOutcome> {
  if (!r.ok) {
    const failures = company.consecutiveFailures + 1;
    const waitMs = r.kind === "rate_limited" && r.retryAfterSec ? Math.max(r.retryAfterSec * 1000, DAY) : backoffDays(failures) * DAY;
    await prisma.company.update({
      where: { id: company.id },
      data: { lastFetchAt: now, lastFetchHealth: "BROKEN", lastFetchDetail: r.detail.slice(0, 300), consecutiveFailures: failures, nextFetchAfter: waitMs ? new Date(now.getTime() + waitMs) : null },
    });
    return { companyId: company.id, name: company.name, health: "BROKEN", detail: r.detail, jobs: 0, newOpenings: 0, closed: 0 };
  }

  const baseline = !company.baselineDoneAt; // the first good fetch: what is open now is not "new today"
  const existing = await prisma.opening.findMany({ where: { companyId: company.id, source: "BOARD" }, select: { id: true, externalId: true } });
  const known = new Map(existing.map((o) => [o.externalId, o.id]));
  const fresh: Prisma.OpeningCreateManyInput[] = [];
  const seenIds: string[] = [];
  for (const j of r.jobs) {
    const id = known.get(j.externalId);
    if (id) seenIds.push(id);
    else
      fresh.push({
        companyId: company.id,
        source: "BOARD",
        externalId: j.externalId.slice(0, 200),
        title: j.title.slice(0, 300),
        location: j.location?.slice(0, 300) ?? null,
        country: j.country?.slice(0, 80) ?? null,
        remote: j.remote,
        url: j.url?.slice(0, 1000) ?? null,
        summary: safeSummary(j.descriptionText),
        firstSeenAt: now,
        lastSeenAt: now,
        baseline,
      });
  }
  if (fresh.length) await prisma.opening.createMany({ data: fresh, skipDuplicates: true });
  if (seenIds.length) await prisma.opening.updateMany({ where: { id: { in: seenIds } }, data: { lastSeenAt: now, closedAt: null } });
  // gone from the board → closed today. Not when the read was partial (we did not see the whole board).
  let closed = 0;
  if (!r.partial) {
    const seenExt = r.jobs.map((j) => j.externalId);
    closed = (await prisma.opening.updateMany({ where: { companyId: company.id, source: "BOARD", closedAt: null, externalId: { notIn: seenExt } }, data: { closedAt: now } })).count;
  }

  const n = r.jobs.length;
  const health = n > 0 ? "OK" : "EMPTY";
  const detail =
    n === 0
      ? r.emptyIsUnverified
        ? "the board answered with no jobs — this provider gives the same answer for a wrong company name, so check the link"
        : "the board answered with no open jobs"
      : r.partial && r.total && r.total > n
        ? `${n} jobs read (the first ${n} of ${r.total}; up to 1,000 per company, page by page)` // RR-434
        : r.partial
          ? `${n} jobs read (part of the board: not every page could be read, so openings not seen stay open)`
        : `${n} open jobs on the board`;
  await prisma.company.update({
    where: { id: company.id },
    data: { lastFetchAt: now, lastFetchHealth: health, lastFetchDetail: detail, lastJobCount: n, consecutiveFailures: 0, nextFetchAfter: null, baselineDoneAt: company.baselineDoneAt ?? now },
  });
  return { companyId: company.id, name: company.name, health, detail, jobs: n, newOpenings: baseline ? 0 : fresh.length, closed };
}

export type RunResult = { refused?: string; runId?: string; outcomes: CompanyOutcome[]; skipped: number };

/**
 * Fetch the due companies (or the given ones). trigger CRON: every active company whose back-off has passed.
 * `companyIds` (the per-company "Fetch now") ignores the back-off but still waits 10 minutes after that company's last fetch.
 */
export async function runRadar(opts: { trigger: FetchTrigger; companyIds?: string[]; now?: Date; adapter?: AdapterOptions; budgetMs?: number } = { trigger: "CRON" }): Promise<RunResult> {
  const now = opts.now ?? new Date();
  const running = await prisma.fetchRun.findFirst({ where: { finishedAt: null, startedAt: { gt: new Date(now.getTime() - STALE_RUN_MS) } } });
  if (running) return { refused: "a fetch is already running — try again in a few minutes", outcomes: [], skipped: 0 };
  if (opts.trigger === "MANUAL" && !opts.companyIds) {
    const last = await prisma.fetchRun.findFirst({ where: { startedAt: { gt: new Date(now.getTime() - MANUAL_COOLDOWN_MS) } }, orderBy: { startedAt: "desc" } });
    if (last) return { refused: "the boards were read less than 10 minutes ago — please wait a little (we read each board politely)", outcomes: [], skipped: 0 };
  }

  const where: Prisma.CompanyWhereInput = opts.companyIds
    ? { id: { in: opts.companyIds }, ats: { not: "MANUAL" }, OR: [{ lastFetchAt: null }, { lastFetchAt: { lt: new Date(now.getTime() - MANUAL_COOLDOWN_MS) } }] }
    : { active: true, ats: { not: "MANUAL" }, boardToken: { not: null }, OR: [{ nextFetchAfter: null }, { nextFetchAfter: { lte: now } }] };
  const companies = await prisma.company.findMany({ where, orderBy: [{ lastFetchAt: { sort: "asc", nulls: "first" } }], select: { id: true, name: true, ats: true, boardToken: true, consecutiveFailures: true, baselineDoneAt: true } });
  if (opts.companyIds && !companies.length) return { refused: "this company was fetched less than 10 minutes ago, or has no board to read", outcomes: [], skipped: 0 };

  const run = await prisma.fetchRun.create({ data: { trigger: opts.trigger, startedAt: now } });
  const outcomes: CompanyOutcome[] = [];
  const budget = opts.budgetMs ?? RUN_BUDGET_MS;
  const t0 = Date.now();
  let next = 0;
  let skipped = 0;
  async function worker() {
    while (next < companies.length) {
      if (Date.now() - t0 > budget) { skipped = companies.length - next; next = companies.length; return; }
      const c = companies[next++];
      let r: BoardResult;
      try {
        r = await fetchBoard(c.ats, c.boardToken ?? "", opts.adapter);
      } catch {
        r = { ok: false, kind: "network", detail: "the reader failed unexpectedly" };
      }
      try {
        outcomes.push(await applyBoardResult(c, r, new Date()));
      } catch {
        outcomes.push({ companyId: c.id, name: c.name, health: "BROKEN", detail: "could not save the result", jobs: 0, newOpenings: 0, closed: 0 });
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, companies.length || 1) }, worker));
  } finally {
    await prisma.fetchRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        companies: outcomes.length,
        ok: outcomes.filter((o) => o.health === "OK").length,
        empty: outcomes.filter((o) => o.health === "EMPTY").length,
        broken: outcomes.filter((o) => o.health === "BROKEN").length,
        skipped,
        newOpenings: outcomes.reduce((a, o) => a + o.newOpenings, 0),
        closed: outcomes.reduce((a, o) => a + o.closed, 0),
        note: skipped ? `${skipped} companies left for the next run (time budget)` : null,
      },
    });
  }
  return { runId: run.id, outcomes, skipped };
}
