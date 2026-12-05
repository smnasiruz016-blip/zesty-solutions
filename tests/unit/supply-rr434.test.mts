// RR-434 · the match score, "Call first", the follow-up lists and the status dates. Pure functions, fake data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { callFirst } from "../../src/lib/supply/call-first.ts";
import { deletedSoon, needsFollowUp, companyNeedsFollowUp, statusDates } from "../../src/lib/supply/follow-up.ts";
import { fits, supplyDemand } from "../../src/lib/supply/match.ts";
import { byScore, matchScore } from "../../src/lib/supply/score.ts";

const DAY = 86_400_000;
const now = new Date("2026-12-05T12:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * DAY);
const job = (o: Partial<{ category: string; country: string; remote: boolean }> = {}) => ({ key: "o1", kind: "opening" as const, title: "T", company: "C", location: "", url: null, category: "Tech & IT", country: "Pakistan", remote: false, ...o });
const worker = (o: Partial<{ country: string; category: string; openTo: string[]; experience: string | null; remote: boolean | null }> = {}) => ({ key: "w1", country: "Pakistan", category: "Tech & IT", openTo: [] as string[], experience: "5 years", remote: null, ...o });

test("score (RR-435 model): 0 when the worker cannot take the job; byScore keeps the order and the minimum", () => {
  // the full RR-435 score is proven in tests/unit/supply-fit.test.mts
  assert.equal(matchScore(worker({ country: "India" }), job()), 0);
  assert.equal(matchScore(worker(), job()) > 0, fits(worker(), job()));
  const sorted = byScore([worker({ experience: "0 years" }), worker(), worker({ country: "India" })], (w) => matchScore(w, job()));
  assert.deepEqual(sorted.map((x) => x.score), [50, 39]); // RR-435b: no shared skill → 0 for skills (was 70, 59 with the old 20)
  assert.deepEqual(byScore([worker({ experience: "0 years" }), worker()], (w) => matchScore(w, job()), 45).map((x) => x.score), [50]);
});

test("Supply & Demand: a worker open to remote also counts in the Remote row, and still in their own country", () => {
  const cells = supplyDemand([{ country: "Remote", category: "Tech & IT" }], [{ country: "Pakistan", category: "Tech & IT", openTo: ["Remote jobs"] }]);
  assert.equal(cells.find((c) => c.country === "Remote")?.workers, 1);
  assert.equal(cells.find((c) => c.country === "Pakistan")?.workers, 1);
});

test("Call first: the three signals, each counted; more signals rank first", () => {
  const o = (companyId: string, days: number, fitting = 0, baseline = false) => ({ companyId, firstSeenAt: ago(days), baseline, fitting });
  const rows = callFirst([
    o("hard", 40), o("hard", 31),
    ...Array.from({ length: 5 }, () => o("burst", 2)),
    ...Array.from({ length: 5 }, () => o("baselineOnly", 2, 0, true)),
    o("all", 45, 2), ...Array.from({ length: 5 }, () => o("all", 1, 1)),
    o("quiet", 3),
  ], now);
  assert.deepEqual(rows.map((r) => r.companyId), ["all", "burst", "hard"]);
  const all = rows[0];
  assert.deepEqual(all.signals, ["hard", "burst", "fits"]);
  assert.equal(all.hardToFill, 1); assert.equal(all.burst, 5); assert.equal(all.fits, 6);
});

test("Follow up: contacted 5+ days ago with no reply; Will be deleted soon: Hacker News at new, limit within 7 days", () => {
  const w = (o: object) => ({ status: "CONTACTED", source: "MANUAL", contactedAt: ago(5), repliedAt: null, createdAt: ago(60), ...o });
  assert.equal(needsFollowUp(w({}), now), true);
  assert.equal(needsFollowUp(w({ contactedAt: ago(4) }), now), false);
  assert.equal(needsFollowUp(w({ status: "REPLIED", repliedAt: ago(1) }), now), false);
  assert.equal(companyNeedsFollowUp({ status: "CONTACTED", contactedAt: ago(6) }, now), true);
  assert.equal(companyNeedsFollowUp({ status: "CLIENT", contactedAt: ago(6) }, now), false);
  const soon = deletedSoon([
    w({ source: "HACKER_NEWS", status: "NEW", contactedAt: null, createdAt: ago(25) }),
    w({ source: "HACKER_NEWS", status: "NEW", contactedAt: null, createdAt: ago(20) }),
    w({ source: "HACKER_NEWS", status: "CONTACTED", createdAt: ago(29) }),
    w({ source: "MANUAL", status: "NEW", createdAt: ago(29) }),
  ], now);
  assert.equal(soon.length, 1);
  assert.equal(soon[0].deleteOn.toISOString(), new Date(ago(25).getTime() + 30 * DAY).toISOString());
});

test("status dates: the first day each step was reached is kept", () => {
  assert.deepEqual(Object.keys(statusDates("CONTACTED", null, now)), ["contactedAt"]);
  assert.deepEqual(Object.keys(statusDates("PLACED", { contactedAt: ago(9), repliedAt: null, placedAt: null }, now)).sort(), ["placedAt", "repliedAt"]);
  assert.deepEqual(statusDates("REPLIED", { contactedAt: ago(9), repliedAt: ago(2), placedAt: null }, now), {});
  assert.deepEqual(statusDates("NEW", null, now), {});
});
