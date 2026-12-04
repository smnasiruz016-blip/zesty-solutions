// RR-432a (8b) · the public job search lists every country that has a job (src/lib/job-country.ts), never a fixed short list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jobCountries, jobCountry, matchesCountry } from "../../src/lib/job-country.ts";

test("a job's country is the last part of its location", () => {
  assert.equal(jobCountry("DHA Phase 8, Lahore, Pakistan"), "Pakistan");
  assert.equal(jobCountry("Dubai, United Arab Emirates"), "United Arab Emirates");
  assert.equal(jobCountry("Berlin, Germany (Hybrid)"), "Germany");
  assert.equal(jobCountry("Remote"), "Remote");
  assert.equal(jobCountry(""), "");
});

test("the filter offers every country that has a job, A–Z, Remote last", () => {
  const jobs = ["Lahore, Pakistan", "Riyadh, Saudi Arabia", "Remote", "São Paulo, Brazil", "Karachi, Pakistan", "Toronto, Canada"].map((location) => ({ location }));
  assert.deepEqual(jobCountries(jobs), ["Brazil", "Canada", "Pakistan", "Saudi Arabia", "Remote"]);
});

test("choosing a country keeps only its jobs; All countries keeps all; old «Abroad» links still work", () => {
  assert.ok(matchesCountry("Lahore, Pakistan", "Pakistan"));
  assert.ok(!matchesCountry("Lahore, Pakistan", "Brazil"));
  assert.ok(matchesCountry("São Paulo, Brazil", "brazil"));
  assert.ok(matchesCountry("anything", "All countries") && matchesCountry("anything", undefined));
  assert.ok(matchesCountry("Berlin, Germany", "Abroad") && !matchesCountry("Lahore, Pakistan", "Abroad"));
});
