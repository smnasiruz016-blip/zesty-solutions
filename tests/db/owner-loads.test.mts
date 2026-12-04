// RR-432a · the owner's two loads on a real Postgres (a throwaway local database or CI's — refuses anything else):
// dry run writes nothing; the load is re-runnable without duplicates and leaves existing rows as they are; the jobs are DRAFTS
// with no closing date and never reach the public site. All data is clearly fake except the (public) starter list of employers.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { getPublicJobs } = await import("../../src/lib/public-jobs.ts");
const { loadDraftJobs, loadStarter, parseJobsMarkdown } = await import("../../scripts/owner/owner-loads.mts");
const { STARTER } = await import("../../scripts/owner/radar-starter-list.mts");

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "StoredFile","Application","Job","Opening","Company" CASCADE`);
});
after(async () => prisma.$disconnect());

const FAKE_JOBS = [
  "| # | Job title | Employer | Location / work mode | Key requirements | How to apply | Posted (approx.) |", "|---|---|---|---|---|---|---|",
  "| 1 | Fake Data Engineer | Example Co | On-site, Lahore | 2 years | jobs@example.test | ~1 Dec 2026 |",
  "| 2 | Fake Support Agent | [client — to confirm] | Remote; anywhere | none | jobs@example.test | ~2 Dec 2026 |",
].join("\n");

test("starter list: dry run writes nothing; the load adds every company as a PROSPECT with its note; a second load adds none", async () => {
  const dry = await loadStarter(prisma, STARTER, false);
  assert.equal(dry.added.length, STARTER.length);
  assert.equal(await prisma.company.count(), 0, "the dry run wrote nothing");
  const first = await loadStarter(prisma, STARTER, true);
  assert.equal(first.added.length, STARTER.length);
  const c = await prisma.company.findMany();
  assert.equal(c.length, STARTER.length);
  assert.ok(c.every((x) => x.status === "PROSPECT" && x.notes.startsWith("starter list, found via https://") && x.boardToken && x.country));
  await prisma.company.update({ where: { id: c[0].id }, data: { status: "CONTACTED", notes: "Saniha called them" } });
  const again = await loadStarter(prisma, STARTER, true);
  assert.deepEqual([again.added.length, again.existing.length], [0, STARTER.length]);
  assert.equal(await prisma.company.count(), STARTER.length, "no duplicates");
  assert.equal((await prisma.company.findUniqueOrThrow({ where: { id: c[0].id } })).notes, "Saniha called them", "an existing company is left as it is");
});

test("draft jobs: loaded as DRAFT with no closing date, none public, re-runnable without duplicates", async () => {
  const rows = parseJobsMarkdown(FAKE_JOBS);
  assert.equal((await loadDraftJobs(prisma, rows, "fake-jobs-file", false)).added.length, 2);
  assert.equal(await prisma.job.count(), 0, "the dry run wrote nothing");
  await loadDraftJobs(prisma, rows, "fake-jobs-file", true);
  const jobs = await prisma.job.findMany({ orderBy: { title: "asc" } });
  assert.deepEqual(jobs.map((j) => [j.title, j.status, j.closingDate, j.workMode]), [["Fake Data Engineer", "DRAFT", null, "On-site"], ["Fake Support Agent", "DRAFT", null, "Remote"]]);
  assert.ok(jobs.every((j) => /Source ref: fake-jobs-file #\d/.test(j.description) && /BEFORE PUBLISHING/.test(j.description)));
  assert.deepEqual(await getPublicJobs(), [], "a draft never reaches the public site");
  await prisma.job.update({ where: { id: jobs[0].id }, data: { title: "Edited by Saniha" } });
  const again = await loadDraftJobs(prisma, rows, "fake-jobs-file", true);
  assert.deepEqual([again.added.length, again.existing.length], [0, 2]);
  assert.equal(await prisma.job.count(), 2);
});
