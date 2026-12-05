// RR-435 GATE · the real match score (src/lib/supply/score.ts). Fake workers and jobs only.
//   "Workers who fit" never counts a worker below 60 — and never leaves out one at 60 or more.
// Proven RED once by scripts/proof/gate-sabotage.mts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fits } from "../../src/lib/supply/match.ts";
import { FIT_MIN, levelOf, matchScore, scoreParts, sharedSkills, workersWhoFit, type Scorable } from "../../src/lib/supply/score.ts";

const w = (o: Partial<Scorable> = {}): Scorable & { key: string } => ({ key: "w", country: "Pakistan", category: "Tech & IT", openTo: [], experience: "5 years", remote: null, skills: [], ...o });
const job = (title: string, o: Partial<{ category: string; country: string; remote: boolean }> = {}) => ({ title, category: "Tech & IT", country: "Pakistan", remote: false, ...o });

test("fit: skills are the main weight — the title's skills the worker has", () => {
  const dev = w({ skills: ["React", "Node.js", "PostgreSQL"] });
  assert.deepEqual(sharedSkills(dev, "Senior Full Stack Engineer (React, Node)").sort(), ["node", "react"]);
  assert.equal(matchScore(dev, job("Senior Full Stack Engineer (React, Node)")), 100); // 50 + 20 + 15 + 15
  assert.equal(matchScore(dev, job("Senior React Developer")), 85); // one skill: 35
  assert.equal(matchScore(w({ skills: ["Python", "Django"] }), job("Senior React Developer")), 50, "skills named, none shared: 0 for skills");
  assert.equal(matchScore(w({ skills: [] }), job("React Developer")), 70, "no skills given: 20, cannot be compared");
  assert.equal(matchScore(w({ skills: ["Python"] }), job("Barista", { category: "Other" })), 20 + 0 + 15 + 15, "a title with no known skill: 20");
});

test("fit: category, place and experience against the title's level", () => {
  assert.equal(scoreParts(w(), job("Data Analyst", { category: "Marketing" })).category, 0);
  assert.equal(matchScore(w({ country: "India" }), job("Data Analyst")), 0, "cannot take it: another country, not open to abroad, not remote");
  assert.equal(scoreParts(w({ country: "India", openTo: ["Jobs abroad"] }), job("Data Analyst")).place, 10);
  assert.equal(scoreParts(w({ country: "India", openTo: ["Remote jobs"] }), job("Data Analyst", { remote: true })).place, 15);
  assert.deepEqual(["Junior QA Tester", "Senior Engineer", "Staff Engineer", "Head of Data", "Data Analyst"].map(levelOf), ["junior", "senior", "lead", "lead", "mid"]);
  assert.equal(scoreParts(w({ experience: "2 years" }), job("Head of Engineering")).experience, 0);
  assert.equal(scoreParts(w({ experience: "10 years" }), job("Junior Developer")).experience, 4);
  assert.equal(scoreParts(w({ experience: null }), job("Developer")).experience, 8);
  assert.equal(scoreParts(w({ experience: "9 years" }), job("Lead Developer")).experience, 15);
});

test("fit: Workers who fit never counts a worker below 60, and never leaves out one at 60 or more", () => {
  const skillsets = [[], ["React"], ["React", "TypeScript"], ["Python", "Django"], ["Excel", "Payroll"], ["Salesforce", "B2B"]];
  const people: (Scorable & { key: string })[] = [];
  let k = 0;
  for (const skills of skillsets)
    for (const country of ["Pakistan", "India", "UK"])
      for (const openTo of [[], ["Jobs abroad"], ["Remote jobs"]])
        for (const experience of [null, "0 years", "3 years", "9 years"])
          for (const category of ["Tech & IT", "Finance & Admin"]) people.push(w({ key: `w${k++}`, skills, country, openTo, experience, category }));
  const jobs = [job("Senior React Developer"), job("Python Engineer", { remote: true }), job("Payroll Accountant", { category: "Finance & Admin" }), job("Head of Sales", { category: "Sales & Business Development", country: "UK" }), job("Junior Data Analyst", { country: "India" })];
  assert.equal(FIT_MIN, 60, "the owner's threshold is 60");
  let between = 0;
  for (const d of jobs) {
    const fit = workersWhoFit(people, d);
    assert.ok(fit.every((x) => x.score >= 60), `${d.title}: a worker below 60 is counted`);
    assert.equal(fit.length, people.filter((p) => matchScore(p, d) >= 60).length, `${d.title}: a worker at 60+ is missing`);
    assert.ok(fit.every((x, i) => i === 0 || fit[i - 1].score >= x.score), "listed by score, highest first");
    between += people.filter((p) => { const s = matchScore(p, d); return s > 0 && s < 60; }).length;
  }
  assert.ok(between > 0, "the sample has workers who score above 0 but below 60 (so the rule is really tested)");
});

test("fit: compared with the category-only rule, a worker in the same category whose skills do not match is no longer counted", () => {
  const py = w({ skills: ["Python", "Django"] });
  const d = job("Senior React Developer");
  assert.equal(fits(py, { ...d, key: "k", kind: "opening", company: "C", location: "", url: null }), true, "before: same category and country → counted");
  assert.equal(workersWhoFit([py], d).length, 0, "after: score 50 → not counted");
});
