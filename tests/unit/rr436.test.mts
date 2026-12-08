// RR-436 · the pure parts of the lively site: the stat switch, the licence switch, the job page's sections, the publish plan for
// Saniha's 11 jobs (owner + Saniha decisions, 8 Dec 2026), the LinkedIn post (Content Pack §5) and the fake-job page (§4).
// Rows here are synthetic (no real job text). Proven RED by scripts/proof/gate-sabotage.mts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { closingDateFor, howToApplyOf, planJob, splitPay, CLIENT, ZESTY } from "../../scripts/owner/rr436-jobs.mts";
import { hasSourceRefLine, sourceRef, type JobRow } from "../../scripts/owner/owner-loads.mts";
import { CLIENT_HOW_TO_APPLY, clientContactProblem } from "../../src/lib/job-publish.ts";
import { FAKE_JOB, fakeJobPoints } from "../../src/lib/fake-job-text.ts";
import { REQUEST, workTypes } from "../../src/lib/forms-text.ts";
import { jobSections, cityOrRemote } from "../../src/lib/job-text.ts";
import { ALMIWORLD_FIRST_LINE, linkedinPost, MAX_JOBS } from "../../src/lib/linkedin-post.ts";
import { LICENCE, STATS, visibleStats, type Stat } from "../../src/lib/site-settings.ts";

test("stats: an item switched off never comes out of visibleStats(); order is kept", () => {
  const all: Stat[] = [
    { id: "a", label: "A", on: true },
    { id: "b", label: "B", on: false },
    { id: "c", label: "C", on: true },
  ];
  assert.deepEqual(visibleStats(all).map((s) => s.id), ["a", "c"]);
  assert.deepEqual(visibleStats(all.map((s) => ({ ...s, on: false }))), []);
  // the site's own settings: the two unconfirmed items are off
  assert.deepEqual(visibleStats().map((s) => s.id), ["filled", "replacement", "first-week", "no-fee"]);
  assert.equal(STATS.length, 6);
});

test("licence OFF: «On-site abroad» is not offered; the fake-job page drops the licence sentence", () => {
  assert.equal(LICENCE.on, false);
  assert.deepEqual([...workTypes(["Remote", "On-site in Pakistan", "On-site abroad", "Hybrid"])], ["Remote", "On-site in Pakistan", "Hybrid"]);
  assert.ok(!(REQUEST.fields.workType.options as readonly string[]).includes("On-site abroad"));
  const off = fakeJobPoints();
  assert.equal(off.length, 7);
  assert.equal(off[1], FAKE_JOB.points[1]);
  assert.ok(!off.join(" ").includes("Ours is"));
  const on = fakeJobPoints({ on: true, number: "TEST-1" });
  assert.equal(on[1], `${FAKE_JOB.points[1]} Ours is TEST-1.`);
});

test("job page: only the three public labels print; other lines stay in the admin", () => {
  const s = jobSections(["Key requirements: React; 3 years", "Pay: $15–30/hour", "How to apply: Apply with Zesty", "Source ref: x#1", "BEFORE PUBLISHING confirm"].join("\n"));
  assert.deepEqual(s, { requirements: "React; 3 years", pay: "$15–30/hour", howToApply: "Apply with Zesty" });
  assert.deepEqual(jobSections("Source ref: x#1\nPosted (approx.): 2w"), { requirements: "", pay: "", howToApply: "" });
  assert.equal(jobSections("Key requirements (from the post): SQL").requirements, "SQL");
});

const rows: JobRow[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => ({
  n,
  title: `Role ${n}`,
  employer: "x",
  location: n % 2 ? "Lahore, Pakistan (on-site)" : "Remote",
  requirements: n === 11 ? "Skill A; skill B. Pay stated in the post: $15–30/hour" : `Skill ${n}`,
  howToApply: n === 5 ? "as #4" : n === 6 ? "as #5" : n === 2 ? "jane.client@example.test · lnkd.in/abc123" : n === 11 ? "careers.example.com (lnkd.in/xyz)" : `Send a CV (${n})`,
  posted: "1w",
}));

test("publish plan: employers, pay only where stated, how-to-apply followed through «as #N»", () => {
  const plans = rows.map((r) => planJob(rows, r, "src"));
  assert.deepEqual(plans.filter((p) => p.employer === CLIENT).map((p) => p.n), [1, 2, 10, 11]);
  assert.deepEqual(plans.filter((p) => p.employer === ZESTY).map((p) => p.n), [3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(plans.filter((p) => p.pay).map((p) => [p.n, p.pay]), [[11, "$15–30/hour"]]);
  assert.equal(howToApplyOf(rows, 6), "Send a CV (4)");
  const s11 = jobSections(plans[10].description);
  assert.deepEqual(s11, { requirements: "Skill A; skill B", pay: "$15–30/hour", howToApply: CLIENT_HOW_TO_APPLY });
  // RR-436 fix: every client job sends candidates to Zesty, with no client email or link; Zesty's own keep their text
  for (const p of plans.filter((x) => x.employer === CLIENT)) { assert.equal(jobSections(p.description).howToApply, CLIENT_HOW_TO_APPLY); assert.equal(clientContactProblem(p), null); }
  assert.equal(jobSections(plans[3].description).howToApply, "Send a CV (4)");
  assert.equal(jobSections(plans[0].description).pay, "");
  assert.deepEqual(splitPay("Only skills"), { requirements: "Only skills", pay: "" });
  const loop = rows.map((r) => (r.n === 4 ? { ...r, howToApply: "as #6" } : r));
  assert.throws(() => howToApplyOf(loop, 4), /circle/);
});

test("closing date = the publish day + 30 days (UTC midnight)", () => {
  assert.equal(closingDateFor(new Date("2026-12-08T22:30:00Z")).toISOString(), "2027-01-07T00:00:00.000Z");
  assert.equal(closingDateFor(new Date("2026-12-09T00:00:00Z")).toISOString(), "2027-01-08T00:00:00.000Z");
});

const pj = (n: number) => ({ id: `id${n}`, title: `Role ${n}`, location: n % 2 ? "Lahore, Pakistan" : "Remote", workMode: n % 2 ? "On-site" : "Remote", category: "Tech & IT" });

test("LinkedIn post: none on a day with no jobs; 1–5 jobs; the §5 template filled", () => {
  assert.equal(linkedinPost([], "https://x.test"), null);
  const one = linkedinPost([pj(1)], "https://x.test") ?? "";
  assert.match(one, /^We're hiring! 1 new role at The Zesty Solutions:/);
  assert.ok(one.includes("https://x.test/jobs/id1"));
  assert.ok(!one.includes("["), "no placeholder left");
  const seven = linkedinPost([1, 2, 3, 4, 5, 6, 7].map(pj), "https://x.test") ?? "";
  assert.match(seven, new RegExp(`^We're hiring! ${MAX_JOBS} new roles`));
  assert.ok(seven.includes("Role 5") && !seven.includes("Role 6"));
  assert.ok(seven.includes("https://x.test/#jobs"));
  assert.ok(!seven.includes("["));
  assert.ok((linkedinPost([pj(2)], "https://x.test", { almiworld: true }) ?? "").startsWith(`${ALMIWORLD_FIRST_LINE}\n`));
  assert.equal(cityOrRemote("Lahore, Pakistan", "On-site"), "Lahore");
  assert.equal(cityOrRemote("Anywhere", "Remote"), "Remote");
});

test("source ref: row #1 is found only by its own line, never inside #10 or #11", () => {
  const d = (n: number) => ["Key requirements: x", "How to apply: y", sourceRef("file", n)].join("\n");
  assert.equal(hasSourceRefLine(d(1), "file", 1), true);
  assert.equal(hasSourceRefLine(d(10), "file", 1), false);
  assert.equal(hasSourceRefLine(d(11), "file", 1), false);
  assert.equal(hasSourceRefLine(d(11), "file", 11), true);
});
