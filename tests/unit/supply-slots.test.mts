// RR-435 GATES · Supply & Demand v2 (src/lib/supply/match.ts, src/lib/supply/slot-view.ts). Fake data only.
//   summary: the category summary's totals equal the sums of the country table (jobs; workers once each);
//   slot:    the slot page's numbers equal its country table row.
// Proven RED once by scripts/proof/gate-sabotage.mts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { categorySummary, isGap, supplyDemand, type Demand } from "../../src/lib/supply/match.ts";
import { cityOf, roleTitles, slotView } from "../../src/lib/supply/slot-view.ts";

const CATS = ["Tech & IT", "Marketing", "Finance & Admin"];
const COUNTRIES = ["Pakistan", "United States", "Remote", "", "Germany"];
let seed = 7;
const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };

const demand: Demand[] = Array.from({ length: 240 }, (_, i) => {
  const country = COUNTRIES[rnd(COUNTRIES.length)];
  return { key: `opening_d${i}`, kind: "opening", title: ["React Developer", "SEO Specialist", "Payroll Accountant", "Data Analyst"][rnd(4)], company: `Company ${rnd(9)}`, location: country ? `City ${rnd(3)}, ${country}` : "", country, category: CATS[rnd(CATS.length)], remote: country === "Remote", url: null, firstSeenAt: new Date(Date.UTC(2026, 10, 1 + rnd(30))) };
});
const workers = Array.from({ length: 90 }, (_, i) => ({
  key: `w_${i}`, name: `Fake Worker ${i}`, country: COUNTRIES[rnd(COUNTRIES.length)], category: rnd(10) === 0 ? "" : CATS[rnd(CATS.length)],
  openTo: [["Remote jobs"], ["Jobs abroad"], [], ["Remote jobs", "Jobs abroad"]][rnd(4)], remote: rnd(5) === 0 ? true : null, experience: `${rnd(12)} years`, skills: [["React"], ["SEO", "Content"], [], ["Excel", "Payroll"]][rnd(4)],
}));

test("summary: the category totals equal the sums of the country table (jobs; and each worker once)", () => {
  const cells = supplyDemand(demand, workers);
  const summary = categorySummary(cells);
  assert.ok(cells.some((c) => c.alsoCounted > 0), "the sample has workers counted in a Remote row too");
  for (const r of summary) {
    const rows = cells.filter((c) => c.category === r.category);
    assert.equal(r.jobs, rows.reduce((a, c) => a + c.openings, 0), `${r.category}: jobs`);
    assert.equal(r.jobs, demand.filter((d) => d.category === r.category).length, `${r.category}: jobs against the openings themselves`);
    assert.equal(r.workers, rows.reduce((a, c) => a + c.workers - c.alsoCounted, 0), `${r.category}: workers`);
    assert.equal(r.workers, workers.filter((w) => w.category === r.category).length, `${r.category}: workers against the workers themselves (each once)`);
    assert.equal(r.gap, r.workers ? Math.round((r.jobs / r.workers) * 10) / 10 : null);
  }
  assert.equal(summary.reduce((a, r) => a + r.jobs, 0), cells.reduce((a, c) => a + c.openings, 0), "grand total of jobs");
  assert.ok(summary.every((r, i) => i === 0 || summary[i - 1].jobs >= r.jobs), "sorted by jobs, largest first");
});

test("slot: the slot page's numbers equal its country table row, for every row", () => {
  const cells = supplyDemand(demand, workers);
  assert.ok(cells.length > 10);
  for (const c of cells) {
    const v = slotView(demand, workers, c.country, c.category);
    assert.equal(v.jobs, c.openings, `${c.country} · ${c.category}: jobs`);
    assert.equal(v.workers, c.workers, `${c.country} · ${c.category}: workers`);
    assert.equal(v.companies.reduce((a, x) => a + x.jobs.length, 0), c.openings, `${c.country} · ${c.category}: the company groups hold every job`);
    assert.equal(v.workerRows.length, c.workers);
  }
});

test("slot page: companies by number of jobs; inside, newest first; every job has a city; up to 3 role titles in the company text", () => {
  const cells = supplyDemand(demand, workers).sort((a, b) => b.openings - a.openings);
  const v = slotView(demand, workers, cells[0].country, cells[0].category);
  assert.ok(v.companies.every((x, i) => i === 0 || v.companies[i - 1].jobs.length >= x.jobs.length));
  for (const co of v.companies) {
    assert.ok(co.jobs.every((j, i) => i === 0 || (co.jobs[i - 1].d.firstSeenAt?.getTime() ?? 0) >= (j.d.firstSeenAt?.getTime() ?? 0)));
    assert.ok(co.jobs.every((j) => j.city && j.city.length > 0));
    assert.ok(co.roles.length >= 1 && co.roles.length <= 3);
    assert.ok(co.msg.subject.startsWith("Candidates for your ") && co.msg.body.includes(co.company));
    assert.ok(co.jobs.every((j) => j.fit.every((f) => f.score >= 60)));
  }
  assert.equal(roleTitles(["A", "B", "C", "D"]), "A, B and C");
  assert.equal(roleTitles(["A"]), "A");
  assert.equal(cityOf({ location: "Lahore, Punjab, Pakistan", remote: false, country: "Pakistan" }), "Lahore");
  assert.equal(cityOf({ location: "", remote: true, country: "Remote" }), "Remote");
  assert.equal(isGap(10, 0), true);
});
