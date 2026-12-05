// RR-433 · behaviour gates on a real Postgres (a throwaway local database or the CI service — refuses any other address).
// Fake data only. Each group is proven RED once by scripts/proof/gate-sabotage.mts (by its name prefix):
//   expired:  a published Zesty job past its closing date leaves the public list, the "X open jobs" count and the sitemap;
//   workers-shown: public worker numbers stay hidden below 25, and hold counts only;
//   worldwide: only open board openings with a link, and only the allowed fields, reach the public door;
//   hn: a re-run adds no duplicates and re-reads nothing; only the listed fields are stored; a removed person is never added
//       again; a Hacker News worker not contacted within 30 days is deleted (owner, 5 Dec 2026), a contacted one is kept.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { countPublicJobs, publicJobIdsForSitemap, readPublicJobs } = await import("../../src/lib/public-jobs.ts");
const { readWorkerNumbers, MIN_WORKERS_SHOWN } = await import("../../src/lib/public-stats.ts");
const { readWorldwide } = await import("../../src/lib/public-worldwide.ts");
const { runHnFeed } = await import("../../src/lib/supply/hn.ts");
const { runRetention } = await import("../../src/lib/intake/retention.ts");
const { addManualWorker } = await import("../../src/lib/supply/workers.ts");

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "Worker","HnSeen","StoredFile","Application","Job","Opening","Company" CASCADE`);
});
after(async () => prisma.$disconnect());

const DAY = 86_400_000;

// ── point 2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test("expired: a published Zesty job past its closing date leaves the site, the count and the sitemap", async () => {
  const now = new Date("2026-12-10T08:00:00Z");
  const live = await prisma.job.create({ data: { title: "LIVE Fake Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "PUBLISHED", publishedAt: now, closingDate: new Date(now.getTime() + 3 * DAY) } });
  const gone = await prisma.job.create({ data: { title: "EXPIRED Fake Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "PUBLISHED", publishedAt: now, closingDate: new Date(now.getTime() - 1 * DAY) } });
  await prisma.job.create({ data: { title: "DRAFT Fake", employer: "[Employer]", location: "Lahore, Pakistan", status: "DRAFT", closingDate: new Date(now.getTime() + 3 * DAY) } });
  const { jobs } = await readPublicJobs({}, now);
  assert.deepEqual(jobs?.map((j) => j.id), [live.id]);
  assert.equal(await countPublicJobs(now), 1, "X open jobs counts only published, unexpired Zesty jobs");
  const ids = (await publicJobIdsForSitemap(now)).map((j) => j.id);
  assert.ok(ids.includes(live.id) && !ids.includes(gone.id), "the expired job is not in the sitemap");
  await prisma.job.update({ where: { id: live.id }, data: { closingDate: new Date(now.getTime() - DAY) } });
  assert.equal(await countPublicJobs(now), 0, "with no open job the count is 0 (the home page then shows no number)");
});

// ── point 7 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const fakeApplication = (i: number) => ({ fullName: `Fake Person ${i}`, phone: `+00 000 ${String(i).padStart(4, "0")}`, email: `fake${i}@example.test`, location: i % 2 ? "Lahore, Pakistan" : "Dubai, UAE", category: "Tech & IT", experience: "1–3", openTo: ["Remote jobs"], consentKeep: true, manageTokenHash: `fake-hash-${i}`, expiresAt: new Date(Date.now() + 100 * DAY) });

test("workers-shown: worker numbers stay hidden below 25 and hold counts only", async () => {
  assert.equal(MIN_WORKERS_SHOWN, 25);
  for (let i = 0; i < 20; i++) await prisma.application.create({ data: fakeApplication(i) });
  for (let i = 0; i < 4; i++) await addManualWorker({ name: `Fake Manual ${i}`, country: "Kenya", category: "Healthcare", experience: "", openTo: [], email: `m${i}@example.test`, phone: "", link: "", notes: "" });
  // Hacker News posters did not register with us: they are never counted
  for (let i = 0; i < 5; i++) await prisma.worker.create({ data: { source: "HACKER_NEWS", name: `fakehn${i}`, category: "Tech & IT", hnItemId: 900 + i, expiresAt: new Date(Date.now() + DAY) } });
  assert.equal(await readWorkerNumbers(), null, "24 registered: nothing is shown");
  await addManualWorker({ name: "Fake Manual 25", country: "Kenya", category: "Healthcare", experience: "", openTo: [], email: "m25@example.test", phone: "", link: "", notes: "" });
  const n = await readWorkerNumbers();
  assert.ok(n, "25 registered: the numbers are shown");
  assert.equal(n.total, 25);
  assert.deepEqual(Object.fromEntries(n.byCategory), { "Tech & IT": 20, Healthcare: 5 });
  assert.deepEqual(Object.fromEntries(n.byCountry), { Pakistan: 10, "United Arab Emirates": 10, Kenya: 5 });
  const text = JSON.stringify(n);
  assert.ok(!/Fake|fake|example\.test|\+00/.test(text), "no name, email or phone in the public numbers");
});

// ── point 1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test("worldwide: only open board openings with a link, and only the allowed fields", async () => {
  const c = await prisma.company.create({ data: { name: "Example Co", ats: "LEVER", boardToken: "fake-board", country: "Germany", status: "CLIENT", notes: "PRIVATE-NOTE" } });
  const now = new Date();
  await prisma.opening.createMany({ data: [
    { companyId: c.id, externalId: "1", title: "Frontend Engineer", location: "Berlin, Germany", url: "https://jobs.example.test/1", summary: "PRIVATE-DESCRIPTION", firstSeenAt: new Date(now.getTime() - DAY) },
    { companyId: c.id, externalId: "2", title: "Closed Role", url: "https://jobs.example.test/2", closedAt: now },
    { companyId: c.id, externalId: "3", title: "Manual Lead", source: "MANUAL", sourceNote: "PRIVATE-SOURCE", url: "https://jobs.example.test/3" },
    { companyId: c.id, externalId: "4", title: "No Link Role" },
    { companyId: c.id, externalId: "5", title: "Account Executive", location: "Remote", remote: true, url: "https://jobs.example.test/5", baseline: true },
  ] });
  const w = await readWorldwide(now);
  assert.ok(w);
  assert.deepEqual(w.openings.map((o) => o.title).sort(), ["Account Executive", "Frontend Engineer"]);
  for (const o of w.openings) assert.deepEqual(Object.keys(o).sort(), ["category", "company", "country", "place", "title", "url"]);
  assert.ok(!/PRIVATE|CLIENT/.test(JSON.stringify(w)), "no description, note or sales status reaches the public door");
  assert.equal(w.numbers.openings, 2);
  assert.equal(w.numbers.newThisWeek, 1, "a baseline opening is not new");
});

// ── point 4 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const THREAD = 1000;
function fakeHn(posts: Record<number, { by: string; text: string } | null>) {
  const calls: string[] = [];
  const get = async (path: string) => {
    calls.push(path);
    if (path === "user/whoishiring.json") return { submitted: [999, THREAD] };
    if (path === "item/999.json") return { id: 999, title: "Ask HN: Who is hiring? (December 2026)", kids: [] };
    if (path === `item/${THREAD}.json`) return { id: THREAD, title: "Ask HN: Who wants to be hired? (December 2026)", kids: Object.keys(posts).map(Number) };
    const id = Number(/item\/(\d+)\.json/.exec(path)?.[1]);
    const p = posts[id];
    return p ? { id, by: p.by, text: p.text, parent: THREAD } : { id, deleted: true, parent: THREAD };
  };
  return { get, calls };
}
const POSTS = {
  2001: { by: "fakeone", text: "Location: Lahore, Pakistan<p>Remote: Yes<p>Willing to relocate: Yes<p>Technologies: React, Node.js<p>Résumé: https:&#x2F;&#x2F;cv.example.test&#x2F;one<p>Email: fake.one [at] example [dot] test<p>Long story about me. SECRET-PROSE" },
  2002: { by: "fakenocontact", text: "Location: Berlin, Germany<p>Remote: No<p>Technologies: Go<p>Email: see profile" },
  2003: null,
  2004: { by: "faketwo", text: "Location: Nairobi, Kenya<p>Remote: no<p>Skills: nursing, patient care<p>Contact: https:&#x2F;&#x2F;example.test&#x2F;faketwo" },
};

test("hn: a re-run adds no duplicates and re-reads nothing; only the listed fields are stored", async () => {
  const a = fakeHn(POSTS);
  const r1 = await runHnFeed({ get: a.get, pauseMs: 0, now: new Date() });
  assert.equal(r1.month, "December 2026");
  assert.equal(r1.added, 2, "the two posts with a contact");
  assert.equal(r1.noContact, 2, "a post without a contact and a deleted post are skipped");
  const b = fakeHn(POSTS);
  const r2 = await runHnFeed({ get: b.get, pauseMs: 0 });
  assert.equal(r2.added, 0);
  assert.equal(r2.read, 0, "nothing is fetched twice");
  assert.equal(r2.alreadyRead, 4);
  assert.equal(await prisma.worker.count(), 2, "no duplicates");
  const one = await prisma.worker.findUniqueOrThrow({ where: { hnItemId: 2001 } });
  assert.deepEqual(
    { name: one.name, location: one.location, country: one.country, remote: one.remote, skills: one.skills, category: one.category, contactEmail: one.contactEmail, contactLink: one.contactLink, postUrl: one.postUrl, hnMonth: one.hnMonth, source: one.source },
    { name: "fakeone", location: "Lahore, Pakistan", country: "Pakistan", remote: true, skills: ["React", "Node.js"], category: "Tech & IT", contactEmail: "fake.one@example.test", contactLink: null, postUrl: "https://news.ycombinator.com/item?id=2001", hnMonth: "December 2026", source: "HACKER_NEWS" },
  );
  // nothing beyond the listed fields: no experience, phone, notes; no other part of the post (the résumé link, the prose)
  assert.equal(one.experience, null);
  assert.equal(one.contactPhone, null);
  assert.equal(one.notes, "");
  assert.ok(!/SECRET-PROSE|cv\.example\.test|relocate/i.test(JSON.stringify(one)), "nothing else from the post is kept");
  const two = await prisma.worker.findUniqueOrThrow({ where: { hnItemId: 2004 } });
  assert.equal(two.contactLink, "https://example.test/faketwo");
  assert.equal(two.contactEmail, null);
  assert.ok(Math.abs(one.expiresAt.getTime() - one.createdAt.getTime() - 183 * DAY) < 5000, "6 months at most");
});

test("hn: a person who was removed is never added again", async () => {
  await runHnFeed({ get: fakeHn(POSTS).get, pauseMs: 0 });
  await prisma.worker.deleteMany({ where: { hnItemId: 2001 } }); // "Remove"
  const r = await runHnFeed({ get: fakeHn(POSTS).get, pauseMs: 0 });
  assert.equal(r.added, 0);
  assert.equal(await prisma.worker.count({ where: { hnItemId: 2001 } }), 0);
});

test("hn: a Hacker News worker not contacted within 30 days is deleted; a contacted one follows the 6-month rule", async () => {
  const now = new Date("2026-12-31T04:00:00Z");
  const added = new Date(now.getTime() - 31 * DAY);
  const mk = (n: number, status: "NEW" | "CONTACTED", source: "HACKER_NEWS" | "MANUAL" = "HACKER_NEWS") => prisma.worker.create({ data: { source, name: `fake${n}`, category: "Tech & IT", status, hnItemId: source === "HACKER_NEWS" ? 3000 + n : null, createdAt: added, expiresAt: new Date(added.getTime() + 183 * DAY) } });
  const uncontacted = await mk(1, "NEW");
  const contacted = await mk(2, "CONTACTED");
  const manual = await mk(3, "NEW", "MANUAL");
  const young = await prisma.worker.create({ data: { source: "HACKER_NEWS", name: "fake4", category: "Tech & IT", hnItemId: 3004, createdAt: new Date(now.getTime() - 29 * DAY), expiresAt: new Date(now.getTime() + 150 * DAY) } });
  const r = await runRetention(now);
  assert.equal(r.hnUncontacted, 1);
  const left = (await prisma.worker.findMany({ select: { id: true } })).map((w) => w.id).sort();
  assert.deepEqual(left, [contacted.id, manual.id, young.id].sort());
  assert.ok(!left.includes(uncontacted.id));
  // after 6 months everyone goes
  await runRetention(new Date(added.getTime() + 184 * DAY));
  assert.equal(await prisma.worker.count({ where: { id: { in: [contacted.id, manual.id] } } }), 0, "contacted and manual workers go after 6 months");
});
