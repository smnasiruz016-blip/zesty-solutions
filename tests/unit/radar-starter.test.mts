// RR-432a · the Job Radar starter list itself (scripts/owner/radar-starter-list.mts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectBoard } from "../../src/lib/radar/detect.ts";
import { careersUrl, STARTER, starterNote } from "../../scripts/owner/radar-starter-list.mts";
import { parseJobsMarkdown, workModeOf } from "../../scripts/owner/owner-loads.mts";

test("starter list: 60–120 companies, no board twice", () => {
  assert.ok(STARTER.length >= 60 && STARTER.length <= 120, `${STARTER.length} companies`);
  const keys = STARTER.map((s) => `${s.ats}:${s.token.toLowerCase()}`);
  assert.equal(new Set(keys).size, keys.length);
});

test("starter list: fully international — no region holds more than about a third", () => {
  const by = new Map<string, number>();
  for (const s of STARTER) by.set(s.region, (by.get(s.region) ?? 0) + 1);
  for (const [region, n] of by) assert.ok(n / STARTER.length <= 0.34, `${region}: ${n} of ${STARTER.length}`);
  assert.ok(by.size >= 7, `only ${by.size} regions`);
});

test("starter list: every careers link reads back (detect.ts) to the same provider and board; the note names it", () => {
  for (const s of STARTER) {
    const d = detectBoard(careersUrl(s.ats, s.token));
    assert.deepEqual(d, { ats: s.ats, token: s.token }, s.name);
    assert.equal(starterNote(s.ats, s.token), `starter list, found via ${careersUrl(s.ats, s.token)}`);
    assert.ok(s.country && s.tags.length, s.name);
  }
});

test("jobs file: the markdown table is read row by row; work mode comes from the location words", () => {
  const md = ["| # | Job title | Employer | Location / work mode | Key requirements | How to apply | Posted |", "|---|---|---|---|---|---|---|",
    "| 1 | Test Analyst | Example Co | Remote; anywhere | 2 years | apply on the site | ~1 Dec |",
    "| 2 | Test Clerk | Example Co | On-site, Lahore | none | apply on the site | ~2 Dec |"].join("\n");
  const rows = parseJobsMarkdown(md);
  assert.deepEqual(rows.map((r) => [r.n, r.title, workModeOf(r.location)]), [[1, "Test Analyst", "Remote"], [2, "Test Clerk", "On-site"]]);
  assert.throws(() => parseJobsMarkdown("| 3 | only | three | cells |"));
});
