// RR-435 · behaviour gates on a real Postgres (a throwaway local database or the CI service — refuses any other address).
// Fake data only. Proven RED once by scripts/proof/gate-sabotage.mts (by name prefix):
//   stale:  an opening missing from 2 full reads, or not seen for 7 days, is closed and is shown NOWHERE public (Jobs worldwide,
//           the live numbers) nor counted in Supply & Demand — even before a run has closed it;
//   paused: a board broken on 3 daily runs in a row is paused (kept, its reason shown) and tried again weekly.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { applyBoardResult, runRadar } = await import("../../src/lib/radar/run.ts");
const { readWorldwide } = await import("../../src/lib/public-worldwide.ts");
const { listDemand } = await import("../../src/lib/supply/workers.ts");
const { healthLine } = await import("../../src/lib/radar/health.ts");
import type { BoardJob, BoardResult } from "../../src/lib/radar/types.ts";

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "Job","Opening","Company","FetchRun" CASCADE`);
});
after(async () => prisma.$disconnect());

const DAY = 86_400_000;
const job = (id: string): BoardJob => ({ externalId: id, title: `STALE-TEST Engineer ${id}`, location: "Lahore", country: "PK", remote: false, url: `https://jobs.lever.co/acme/${id}`, descriptionText: null, department: null });
const ok = (jobs: BoardJob[], more: Partial<Extract<BoardResult, { ok: true }>> = {}): BoardResult => ({ ok: true, jobs, ...more });
const company = async (name: string) => prisma.company.create({ data: { name, ats: "LEVER", boardToken: name.toLowerCase(), careersUrl: `https://jobs.lever.co/${name.toLowerCase()}` } });
const fresh = async (id: string) => prisma.company.findUniqueOrThrow({ where: { id } });
/** every place the public (and the admin Supply & Demand) can see an opening */
async function shown(now: Date) {
  const ww = await readWorldwide(now);
  const demand = await listDemand(now);
  return { worldwide: (ww?.openings ?? []).map((o) => o.title), live: ww?.numbers.openings ?? -1, supply: demand.filter((d) => d.kind === "opening").map((d) => d.title) };
}

test("stale: an opening missing from 2 full reads in a row is closed and shown nowhere public", async () => {
  const c = await company("Acme");
  const t = (h: number) => new Date(Date.now() - 3 * DAY + h * 3_600_000);
  await applyBoardResult(await fresh(c.id), ok([job("A"), job("B")]), t(0));
  await applyBoardResult(await fresh(c.id), ok([job("A")]), t(1));
  let s = await shown(t(1));
  assert.ok(s.worldwide.includes("STALE-TEST Engineer B"), "missing from ONE full read: still open");
  await applyBoardResult(await fresh(c.id), ok([job("A")], { partial: true, total: 900 }), t(2));
  s = await shown(t(2));
  assert.ok(s.worldwide.includes("STALE-TEST Engineer B"), "a partial read does not count as a miss");
  await applyBoardResult(await fresh(c.id), ok([job("A")]), t(3));
  const b = await prisma.opening.findFirstOrThrow({ where: { companyId: c.id, externalId: "B" } });
  assert.ok(b.closedAt, "missing from 2 full reads in a row → closed");
  s = await shown(t(3));
  assert.deepEqual(s.worldwide, ["STALE-TEST Engineer A"], "Jobs worldwide");
  assert.equal(s.live, 1, "the live numbers");
  assert.deepEqual(s.supply, ["STALE-TEST Engineer A"], "Supply & Demand");
});

test("stale: an opening not seen for 7 days is shown nowhere, even on a partial board before any run; a run then closes it", async () => {
  const c = await company("Bigco");
  const now = new Date();
  await applyBoardResult(await fresh(c.id), ok([job("old"), job("new")]), new Date(now.getTime() - 9 * DAY));
  // only partial reads since: "new" is seen, "old" is never seen again (a board cut off by the page limit)
  await applyBoardResult(await fresh(c.id), ok([job("new")], { partial: true, total: 5000 }), new Date(now.getTime() - 3 * DAY));
  await prisma.opening.updateMany({ where: { companyId: c.id, externalId: "old" }, data: { closedAt: null } }); // as if no run had closed it yet
  assert.equal((await prisma.opening.findFirstOrThrow({ where: { companyId: c.id, externalId: "old" } })).closedAt, null);
  const s = await shown(now);
  assert.ok(!s.worldwide.includes("STALE-TEST Engineer old"), "Jobs worldwide never lists an opening unseen for 7 days");
  assert.equal(s.live, 1, "nor the live numbers");
  assert.ok(!s.supply.includes("STALE-TEST Engineer old"), "nor Supply & Demand");
  // a run on ANOTHER board (this one is paused / not due) still closes it
  await prisma.company.update({ where: { id: c.id }, data: { nextFetchAfter: new Date(now.getTime() + 5 * DAY) } });
  const r = await runRadar({ trigger: "CRON", adapter: { fetchImpl: (async () => new Response("[]", { status: 200 })) as typeof fetch } });
  assert.equal(r.staleClosed, 1, "the run closes the opening not seen for 7 days");
  assert.ok((await prisma.opening.findFirstOrThrow({ where: { companyId: c.id, externalId: "old" } })).closedAt);
  assert.equal((await prisma.opening.findFirstOrThrow({ where: { companyId: c.id, externalId: "new" } })).closedAt, null, "an opening seen 3 days ago stays open");
});

test("paused: a board broken on 3 daily runs in a row is paused, kept with its reason, and tried again weekly", async () => {
  const c = await company("Flaky");
  await applyBoardResult(await fresh(c.id), ok([job("1")]), new Date("2026-12-01T04:00:00Z"));
  const fail: BoardResult = { ok: false, kind: "network", detail: "the board could not be reached" };
  for (let k = 1; k <= 3; k++) await applyBoardResult(await fresh(c.id), fail, new Date(Date.UTC(2026, 11, 1 + k, 4)));
  const p = await fresh(c.id);
  assert.ok(p.pausedAt && p.active, "paused, not deleted, still active");
  assert.equal(Math.round(((p.nextFetchAfter?.getTime() ?? 0) - Date.UTC(2026, 11, 4, 4)) / DAY), 7, "tried again in a week");
  assert.match(healthLine(p).text, /^PAUSED — the board could not be reached \(3 daily runs failed in a row; kept, tried again weekly/);
  assert.equal(await prisma.company.count(), 1);
});
