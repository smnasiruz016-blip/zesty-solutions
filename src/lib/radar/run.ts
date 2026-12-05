// The daily fetch (spec §4.2–4.3, §4.6). One run reads each due company's board ONCE, then records:
//   - new openings (first seen), openings still there (last seen), openings gone from the board (closed on);
//   - the company's health line: OK, EMPTY or BROKEN, with the reason. A broken fetch never reads as "0 jobs".
// RR-435 (src/lib/radar/open.ts):
//   - an opening is closed when it is missing from 2 successful FULL reads of its board in a row (a partial read never counts);
//   - an opening not seen for 7 days is closed, whatever the read type (also on a partial, broken or paused board);
//   - a board broken on 3 daily runs in a row is PAUSED: kept, shown in the admin with its reason, and tried again weekly
//     (the first two failures are retried on the next daily run; a 429's Retry-After is honoured).
// Runs do not overlap, and a manual "Fetch now" is refused within 10 minutes of the last run (polite to the boards).
import type { Company, FetchTrigger, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { fetchBoard } from "./adapters";
import { MISSED_FULL_READS, staleWhere } from "./open";
import { safeSummary } from "./summary";
import type { AdapterOptions, BoardResult } from "./types";

export const RUN_BUDGET_MS = 240_000; // stop starting new companies after 4 minutes (the function limit is higher)
export const CONCURRENCY = 3;
export const MANUAL_COOLDOWN_MS = 10 * 60_000;
export const STALE_RUN_MS = 15 * 60_000;
const DAY = 86_400_000;
export const PAUSE_AFTER_FAILURES = 3; // RR-435: broken on 3 daily runs in a row → paused
export const PAUSED_RETRY_DAYS = 7; // … and tried again weekly

/** days to wait before the next try, after n consecutive failures (RR-435: daily, then weekly once paused) */
export function backoffDays(failures: number): number {
  return failures >= PAUSE_AFTER_FAILURES ? PAUSED_RETRY_DAYS : 0;
}

/** RR-435: close the board openings not seen for 7 days (one company, or all); returns how many were closed */
export async function closeStale(now: Date, companyId?: string): Promise<number> {
  return (await prisma.opening.updateMany({ where: staleWhere(now, companyId), data: { closedAt: now } })).count;
}

export type CompanyOutcome = { companyId: string; name: string; health: "OK" | "EMPTY" | "BROKEN"; detail: string; jobs: number; newOpenings: number; closed: number };

/** Store one board answer for one company. Exported for the tests (they pass a recorded answer instead of the network). */
export async function applyBoardResult(company: Pick<Company, "id" | "name" | "consecutiveFailures" | "baselineDoneAt"> & { pausedAt?: Date | null }, r: BoardResult, now = new Date()): Promise<CompanyOutcome> {
  if (!r.ok) {
    const failures = company.consecutiveFailures + 1;
    const paused = failures >= PAUSE_AFTER_FAILURES;
    const waitDays = backoffDays(failures) * DAY;
    const waitMs = r.kind === "rate_limited" && r.retryAfterSec ? Math.max(r.retryAfterSec * 1000, DAY, waitDays) : waitDays;
    await prisma.company.update({
      where: { id: company.id },
      data: { lastFetchAt: now, lastFetchHealth: "BROKEN", lastFetchDetail: r.detail.slice(0, 300), consecutiveFailures: failures, nextFetchAfter: waitMs ? new Date(now.getTime() + waitMs) : null, pausedAt: paused ? (company.pausedAt ?? now) : null },
    });
    const closed = await closeStale(now, company.id); // RR-435: unseen for 7 days → closed, also on a broken board
    return { companyId: company.id, name: company.name, health: "BROKEN", detail: r.detail, jobs: 0, newOpenings: 0, closed };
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
  if (seenIds.length) await prisma.opening.updateMany({ where: { id: { in: seenIds } }, data: { lastSeenAt: now, closedAt: null, missedReads: 0 } });
  // RR-435: missing from a FULL read → one more miss; missing from 2 full reads in a row → closed today. A partial read (we did
  // not see the whole board) counts nothing; such an opening is closed only once it has not been seen for 7 days (below).
  let closed = 0;
  if (!r.partial) {
    const missing = { companyId: company.id, source: "BOARD" as const, closedAt: null, externalId: { notIn: r.jobs.map((j) => j.externalId) } };
    await prisma.opening.updateMany({ where: missing, data: { missedReads: { increment: 1 } } });
    closed = (await prisma.opening.updateMany({ where: { ...missing, missedReads: { gte: MISSED_FULL_READS } }, data: { closedAt: now } })).count;
  }
  closed += await closeStale(now, company.id);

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
    data: { lastFetchAt: now, lastFetchHealth: health, lastFetchDetail: detail, lastJobCount: n, consecutiveFailures: 0, nextFetchAfter: null, pausedAt: null, baselineDoneAt: company.baselineDoneAt ?? now },
  });
  return { companyId: company.id, name: company.name, health, detail, jobs: n, newOpenings: baseline ? 0 : fresh.length, closed };
}

export type RunResult = { refused?: string; runId?: string; outcomes: CompanyOutcome[]; skipped: number; staleClosed?: number };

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
  const companies = await prisma.company.findMany({ where, orderBy: [{ lastFetchAt: { sort: "asc", nulls: "first" } }], select: { id: true, name: true, ats: true, boardToken: true, consecutiveFailures: true, baselineDoneAt: true, pausedAt: true } });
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
  let staleClosed = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, companies.length || 1) }, worker));
    // RR-435: also the boards not read in this run (paused, backed off, inactive): unseen for 7 days → closed
    if (!opts.companyIds) staleClosed = await closeStale(new Date());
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
        closed: outcomes.reduce((a, o) => a + o.closed, 0) + staleClosed,
        note: [skipped ? `${skipped} companies left for the next run (time budget)` : "", staleClosed ? `${staleClosed} openings on boards not read today closed (not seen for 7 days)` : ""].filter(Boolean).join(" · ") || null,
      },
    });
  }
  return { runId: run.id, outcomes, skipped, staleClosed };
}
