// Radar storage on a real Postgres (a throwaway local database or the CI service — never a shared one: the test refuses any
// address that is not on this machine). Run: DATABASE_URL=postgresql://postgres@127.0.0.1:PORT/zesty_test node --import tsx --test tests/db/*.test.mts
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { applyBoardResult, runRadar } = await import("../../src/lib/radar/run.ts");
const { addCompany, importCompaniesCsv } = await import("../../src/lib/radar/companies.ts");
const { getPublicJobs } = await import("../../src/lib/public-jobs.ts");
import type { BoardJob, BoardResult } from "../../src/lib/radar/types.ts";

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "Job","Opening","Company","FetchRun","Setting","AdminSession","AdminInvite","AdminUser" CASCADE`);
});
after(async () => prisma.$disconnect());

const job = (id: string, title = `Engineer ${id}`, extra: Partial<BoardJob> = {}): BoardJob => ({ externalId: id, title, location: "Lahore", country: "PK", remote: false, url: `https://jobs.lever.co/acme/${id}`, descriptionText: null, department: null, ...extra });
const ok = (jobs: BoardJob[], more: Partial<Extract<BoardResult, { ok: true }>> = {}): BoardResult => ({ ok: true, jobs, ...more });
const fresh = async (id: string) => prisma.company.findUniqueOrThrow({ where: { id } });
const open = async (companyId: string) => (await prisma.opening.findMany({ where: { companyId, closedAt: null }, orderBy: { externalId: "asc" } })).map((o) => o.externalId);

test("first fetch is the baseline; then new, still-open and closed openings are recorded", async () => {
  const a = await addCompany({ name: "Acme", careersUrl: "https://jobs.lever.co/acme" });
  assert.ok(a.ok && a.ats === "LEVER");
  const id = a.ok ? a.id : "";
  const t0 = new Date("2026-12-01T04:00:00Z");
  const r1 = await applyBoardResult(await fresh(id), ok([job("A"), job("B")]), t0);
  assert.equal(r1.health, "OK");
  assert.equal(r1.newOpenings, 0, "openings already open when the company was added are not new");
  assert.equal((await prisma.opening.count({ where: { companyId: id, baseline: true } })), 2);

  const t1 = new Date("2026-12-02T04:00:00Z");
  const r2 = await applyBoardResult(await fresh(id), ok([job("A"), job("C")]), t1);
  assert.equal(r2.newOpenings, 1);
  assert.equal(r2.closed, 0, "RR-435: missing from ONE full read is not enough");
  assert.deepEqual(await open(id), ["A", "B", "C"]);
  const t1b = new Date("2026-12-02T16:00:00Z");
  const r2b = await applyBoardResult(await fresh(id), ok([job("A"), job("C")]), t1b);
  assert.equal(r2b.closed, 1, "missing from 2 full reads in a row → closed");
  assert.deepEqual(await open(id), ["A", "C"]);
  const b = await prisma.opening.findFirstOrThrow({ where: { companyId: id, externalId: "B" } });
  assert.equal(b.closedAt?.toISOString(), t1b.toISOString(), "closed on the second full read it was missing from");
  const c = await prisma.opening.findFirstOrThrow({ where: { companyId: id, externalId: "C" } });
  assert.equal(c.baseline, false);
  assert.equal(c.firstSeenAt.toISOString(), t1.toISOString());
  const aRow = await prisma.opening.findFirstOrThrow({ where: { companyId: id, externalId: "A" } });
  assert.equal(aRow.firstSeenAt.toISOString(), t0.toISOString());
  assert.equal(aRow.lastSeenAt.toISOString(), t1b.toISOString());

  // B comes back: it is open again (not a second row)
  await applyBoardResult(await fresh(id), ok([job("A"), job("B"), job("C")]), new Date("2026-12-03T04:00:00Z"));
  assert.deepEqual(await open(id), ["A", "B", "C"]);
  assert.equal(await prisma.opening.count({ where: { companyId: id } }), 3);
});

test("a broken fetch is BROKEN, closes nothing; tried again daily, and after 3 daily failures PAUSED and tried weekly (RR-435)", async () => {
  const a = await addCompany({ name: "Beta", careersUrl: "https://boards.greenhouse.io/beta" });
  const id = a.ok ? a.id : "";
  await applyBoardResult(await fresh(id), ok([job("1"), job("2")]), new Date("2026-12-01T04:00:00Z"));
  const fail: BoardResult = { ok: false, kind: "not_found", detail: "HTTP 404 — board not found (check the careers link)" };
  const days: (number | null)[] = [];
  for (let k = 1; k <= 4; k++) {
    const at = new Date(Date.UTC(2026, 11, 1 + k, 4));
    const r = await applyBoardResult(await fresh(id), fail, at);
    assert.equal(r.health, "BROKEN");
    const c = await fresh(id);
    assert.equal(c.lastFetchHealth, "BROKEN");
    assert.equal(c.consecutiveFailures, k);
    assert.match(c.lastFetchDetail ?? "", /404/);
    assert.equal(c.lastJobCount, 2, "a broken fetch does not overwrite the last real count with 0");
    days.push(c.nextFetchAfter ? Math.round((c.nextFetchAfter.getTime() - at.getTime()) / 86_400_000) : null);
    assert.equal(!!c.pausedAt, k >= 3, `paused only from the 3rd failure in a row (failure ${k})`);
  }
  assert.deepEqual(days, [null, null, 7, 7]);
  assert.deepEqual(await open(id), ["1", "2"], "openings stay open while the board is broken");
  await applyBoardResult(await fresh(id), ok([job("1")]), new Date("2026-12-09T04:00:00Z"));
  const back = await fresh(id);
  assert.equal(back.lastFetchHealth, "OK");
  assert.equal(back.consecutiveFailures, 0);
  assert.equal(back.nextFetchAfter, null);
  assert.equal(back.pausedAt, null, "a good read un-pauses the board");
});

test("an empty board is EMPTY (not broken) and closes what disappeared; a partial read closes nothing", async () => {
  const a = await addCompany({ name: "Gamma", careersUrl: "https://careers.smartrecruiters.com/Gamma" });
  const id = a.ok ? a.id : "";
  await applyBoardResult(await fresh(id), ok([job("x"), job("y")]), new Date("2026-12-01T04:00:00Z"));
  await applyBoardResult(await fresh(id), ok([job("x")], { partial: true, total: 5000 }), new Date("2026-12-02T04:00:00Z"));
  assert.deepEqual(await open(id), ["x", "y"], "a partial read never closes an opening it did not see");
  assert.match((await fresh(id)).lastFetchDetail ?? "", /first 1 of 5000/);
  const e = await applyBoardResult(await fresh(id), ok([], { emptyIsUnverified: true }), new Date("2026-12-03T04:00:00Z"));
  assert.equal(e.health, "EMPTY");
  assert.match(e.detail, /check the link/);
  assert.deepEqual(await open(id), ["x", "y"], "each missed 1 full read so far (the partial read did not count)");
  await applyBoardResult(await fresh(id), ok([], { emptyIsUnverified: true }), new Date("2026-12-04T04:00:00Z"));
  assert.deepEqual(await open(id), []);
});

test("stored summaries carry no personal data", async () => {
  const a = await addCompany({ name: "Delta", careersUrl: "https://jobs.ashbyhq.com/delta" });
  const id = a.ok ? a.id : "";
  await applyBoardResult(await fresh(id), ok([]), new Date("2026-12-01T04:00:00Z"));
  const desc = "Build our cloud platform. Questions? Email the recruiter at recruiter@delta.example or call +92 321 7654321."; // synthetic-test-data
  await applyBoardResult(await fresh(id), ok([job("p", "Platform Engineer", { descriptionText: desc })]), new Date("2026-12-02T04:00:00Z"));
  const o = await prisma.opening.findFirstOrThrow({ where: { companyId: id } });
  assert.equal(o.summary, "Build our cloud platform. Questions?", "the sentence with the email and phone is dropped whole");
  const everything = JSON.stringify(await prisma.opening.findMany());
  assert.ok(!/@|7654321/.test(everything), "no email or phone anywhere in the stored openings");
});

test("runRadar: one request per company, BROKEN and OK side by side, a run log, and a polite cooldown", async () => {
  const good = await addCompany({ name: "Good", careersUrl: "https://jobs.lever.co/good" });
  const gone = await addCompany({ name: "Gone", careersUrl: "https://jobs.lever.co/gone" });
  await addCompany({ name: "Hand", careersUrl: "https://acme.example/careers" }); // MANUAL: never fetched
  const later = await addCompany({ name: "Later", careersUrl: "https://jobs.lever.co/later" });
  await prisma.company.update({ where: { id: later.ok ? later.id : "" }, data: { nextFetchAfter: new Date(Date.now() + 86_400_000) } });
  const calls: string[] = [];
  const fetchImpl = (async (u: string | URL) => {
    calls.push(String(u));
    if (String(u).includes("/gone")) return new Response("Not Found", { status: 404 });
    return new Response(JSON.stringify([{ id: "g1", text: "Go Developer", categories: { location: "Remote" }, workplaceType: "remote", hostedUrl: "https://jobs.lever.co/good/g1" }]), { status: 200 });
  }) as typeof fetch;
  const r = await runRadar({ trigger: "CRON", adapter: { fetchImpl } });
  assert.equal(r.refused, undefined);
  assert.equal(calls.length, 2, "one request for each due company with a board; the backed-off and the manual one are not asked");
  assert.equal(new Set(calls).size, 2);
  const byName = Object.fromEntries(r.outcomes.map((o) => [o.name, o.health]));
  assert.deepEqual(byName, { Good: "OK", Gone: "BROKEN" });
  const run = await prisma.fetchRun.findFirstOrThrow({ where: { id: r.runId } });
  assert.ok(run.finishedAt && run.ok === 1 && run.broken === 1 && run.companies === 2);
  const again = await runRadar({ trigger: "MANUAL", adapter: { fetchImpl } });
  assert.match(again.refused ?? "", /less than 10 minutes ago/);
  assert.equal(calls.length, 2, "the refused run made no request");
  const one = await runRadar({ trigger: "MANUAL", companyIds: [good.ok ? good.id : ""], adapter: { fetchImpl } });
  assert.match(one.refused ?? "", /less than 10 minutes/);
});

test("CSV import: readable boards, manual companies, duplicates skipped", async () => {
  const res = await importCompaniesCsv("name,careers_url,country,tags,status\nAcme,https://jobs.eu.lever.co/acme,Germany,fintech;eu,prospect\nLocal Soft,https://localsoft.example/careers,Pakistan,,client\nAcme again,https://jobs.eu.lever.co/acme,,,\n");
  assert.equal(res.added, 2);
  assert.equal(res.manual, 1);
  assert.equal(res.skipped.length, 1);
  const acme = await prisma.company.findFirstOrThrow({ where: { name: "Acme" } });
  assert.equal(acme.ats, "LEVER_EU");
  assert.deepEqual(acme.tags, ["fintech", "eu"]);
  assert.equal((await prisma.company.findFirstOrThrow({ where: { name: "Local Soft" } })).status, "CLIENT");
});

test("public jobs: only published jobs before their closing date — never a radar opening or a draft", async () => {
  const a = await addCompany({ name: "Epsilon", careersUrl: "https://jobs.lever.co/epsilon" });
  const id = a.ok ? a.id : "";
  await applyBoardResult(await fresh(id), ok([]), new Date());
  await applyBoardResult(await fresh(id), ok([job("canary", "RADAR-CANARY Engineer")]), new Date());
  const day = 86_400_000;
  await prisma.job.createMany({
    data: [
      { title: "DRAFT-CANARY Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "DRAFT", closingDate: new Date(Date.now() + 9 * day) },
      { title: "EXPIRED-CANARY Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "PUBLISHED", closingDate: new Date(Date.now() - 2 * day), publishedAt: new Date() },
      { title: "NODATE-CANARY Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "PUBLISHED", closingDate: null, publishedAt: new Date() },
      { title: "LIVE Flutter Developer", employer: "[Employer]", location: "Dubai, UAE", status: "PUBLISHED", closingDate: new Date(Date.now() + 9 * day), publishedAt: new Date(), skills: ["Flutter"] },
    ],
  });
  const jobs = await getPublicJobs();
  assert.deepEqual(jobs?.map((j) => j.title), ["LIVE Flutter Developer"]);
  assert.deepEqual((await getPublicJobs({ country: "Pakistan" }))?.length, 0);
  assert.deepEqual((await getPublicJobs({ q: "flutter", country: "Abroad" }))?.map((j) => j.title), ["LIVE Flutter Developer"]);
});
