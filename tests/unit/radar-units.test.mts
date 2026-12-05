import { test } from "node:test";
import assert from "node:assert/strict";
import { detectBoard } from "../../src/lib/radar/detect.ts";
import { looksPersonal, plainText, safeSummary } from "../../src/lib/radar/summary.ts";
import { DEFAULT_IT_KEYWORDS, itMatcher, normaliseKeywords } from "../../src/lib/radar/keywords.ts";
import { parseCsv, readCompaniesCsv } from "../../src/lib/radar/csv.ts";
import { healthLine } from "../../src/lib/radar/health.ts";
import { backoffDays } from "../../src/lib/radar/run.ts";

test("detect: every provider and URL form from spec §4.1", () => {
  const cases: [string, string | null, string | null][] = [
    ["https://boards.greenhouse.io/acme", "GREENHOUSE", "acme"],
    ["boards.greenhouse.io/acme/jobs/123", "GREENHOUSE", "acme"],
    ["https://job-boards.greenhouse.io/acme", "GREENHOUSE", "acme"],
    ["https://boards.greenhouse.io/embed/job_board?for=acme", "GREENHOUSE", "acme"],
    ["https://boards-api.greenhouse.io/v1/boards/acme/jobs", "GREENHOUSE", "acme"],
    ["https://jobs.lever.co/acme", "LEVER", "acme"],
    ["https://jobs.lever.co/acme/1234-abcd", "LEVER", "acme"],
    ["https://jobs.eu.lever.co/acme", "LEVER_EU", "acme"],
    ["https://api.eu.lever.co/v0/postings/acme?mode=json", "LEVER_EU", "acme"],
    ["https://jobs.ashbyhq.com/acme", "ASHBY", "acme"],
    ["https://api.ashbyhq.com/posting-api/job-board/acme", "ASHBY", "acme"],
    ["https://apply.workable.com/acme/", "WORKABLE", "acme"],
    ["https://acme.workable.com", "WORKABLE", "acme"],
    ["https://www.workable.com/api/accounts/acme?details=true", "WORKABLE", "acme"],
    ["https://careers.smartrecruiters.com/Acme1", "SMARTRECRUITERS", "Acme1"],
    ["https://jobs.smartrecruiters.com/Acme1/744000", "SMARTRECRUITERS", "Acme1"],
    ["https://boards.greenhouse.io/", null, null],
    ["https://jobs.lever.co/", null, null],
    ["https://www.linkedin.com/company/acme/jobs", null, null],
    ["https://acme.com/careers", null, null],
    ["not a url at all", null, null],
  ];
  for (const [url, ats, token] of cases) {
    const d = detectBoard(url);
    assert.equal(d.ats, ats, url);
    if (d.ats) assert.equal(d.token, token, url);
  }
  const li = detectBoard("https://www.linkedin.com/jobs/view/1");
  assert.ok(!li.ats && /LinkedIn is never read/.test(li.reason));
});

test("summary: personal data never survives (spec §4.3)", () => {
  const text = [
    "We build payment software for clinics.",
    "Contact our recruiter Jane Smith at jane.smith@acme.example or +92 300 1234567 for questions.", // synthetic-test-data
    "You will own our Node.js services. Hi, I'm Tom, the hiring manager — DM me on LinkedIn.",
    "Apply via https://acme.example/apply. Phone: 0300 1234567.", // synthetic-test-data
  ].join("\n");
  const s = safeSummary(text)!;
  assert.match(s, /payment software/);
  assert.match(s, /Node\.js services/);
  for (const bad of ["Jane", "Smith", "@", "1234567", "Tom", "LinkedIn", "http", "recruiter"]) assert.ok(!s.includes(bad), `kept «${bad}»: ${s}`);
  assert.equal(looksPersonal(s), false);
  assert.ok(safeSummary("x".repeat(2000))!.length <= 280);
  assert.equal(safeSummary("Email me: a@b.example"), null);
  assert.equal(plainText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;"), "Hello & welcome");
});

test("IT filter: whole words, editable, case-insensitive", () => {
  const isIT = itMatcher(DEFAULT_IT_KEYWORDS);
  for (const t of ["Senior React Developer", "QA Automation Engineer", "Cloud / DevOps Engineer", "Data Analyst", "UI/UX Designer", "Head of IT"]) assert.ok(isIT(t), t);
  for (const t of ["Account Executive", "Office Manager", "Metadata Librarian", "Chef"]) assert.ok(!isIT(t), t);
  assert.ok(itMatcher(["chef"])("Head Chef"));
  assert.deepEqual(normaliseKeywords(" QA,\nDevOps \n\nqa "), ["qa", "devops"]);
});

test("CSV: quotes, header names, statuses, and refusal of personal columns", () => {
  assert.deepEqual(parseCsv('a,"b, c","d ""q"""\r\n1,2,3\n'), [["a", "b, c", 'd "q"'], ["1", "2", "3"]]);
  const ok = readCompaniesCsv("name,careers_url,country,tags,status,notes\nAcme,https://jobs.lever.co/acme,Germany,fintech;remote,client,Big\n,https://x.example,,,,\nBeta,,Pakistan,,weird,\n");
  assert.equal(ok.rows.length, 2);
  assert.deepEqual(ok.rows[0].tags, ["fintech", "remote"]);
  assert.equal(ok.rows[0].status, "CLIENT");
  assert.equal(ok.rows[1].status, null);
  assert.equal(ok.errors.length, 2);
  const refused = readCompaniesCsv("name,careers_url,contact_email\nAcme,https://jobs.lever.co/acme,someone@acme.example\n");
  assert.equal(refused.rows.length, 0);
  assert.match(refused.errors[0], /personal contact data/);
});

test("health line: BROKEN shows the reason and never «0 jobs»; empty is «empty»", () => {
  const base = { ats: "LEVER" as const, lastFetchAt: new Date("2026-12-04T04:00:00Z"), consecutiveFailures: 0, nextFetchAfter: null };
  const broken = healthLine({ ...base, lastFetchHealth: "BROKEN", lastFetchDetail: "HTTP 404 — board not found (check the careers link)", consecutiveFailures: 2, nextFetchAfter: new Date("2026-12-05T04:00:00Z") });
  assert.equal(broken.tone, "bad");
  assert.match(broken.text, /^BROKEN — HTTP 404/);
  assert.doesNotMatch(broken.text, /\b0 jobs\b/);
  const empty = healthLine({ ...base, lastFetchHealth: "EMPTY", lastFetchDetail: "the board answered with no open jobs" });
  assert.equal(empty.tone, "warn");
  assert.match(empty.text, /^Board empty/);
  assert.equal(healthLine({ ...base, ats: "MANUAL", lastFetchHealth: "NEVER", lastFetchDetail: null }).tone, "idle");
  assert.match(healthLine({ ...base, lastFetchHealth: "NEVER", lastFetchAt: null, lastFetchDetail: null }).text, /Not fetched yet/);
});

test("back-off after failures: next run, then 1, 3 and 7 days", () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(backoffDays), [0, 0, 7, 7, 7]); // RR-435: daily, then paused and tried weekly
});
