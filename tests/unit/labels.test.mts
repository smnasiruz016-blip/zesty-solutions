// Owner decision 23 Dec 2026 · the labels search engines read, the job pages' titles and the heading of /live-job-market.
// The jobs here are made up in the shape of the live ones (no real job text). Each test is RED on the code before this change.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const lib = () => import("../../src/lib/labels.ts");
const DAY = new Date("2027-01-07T00:00:00Z");
const job = (x: object = {}) => ({ id: "cmtestjob0001", title: "Data Engineer", employer: "The Zesty Solutions", location: "On-site, Lahore", workMode: "On-site", description: "Key requirements: Python & SQL\nHow to apply: hiring@thezestysolutions.com\nSource ref: secret-note", closingDate: DAY, publishedAt: new Date("2026-12-08T10:00:00Z"), ...x });

test("labels: a job carries its real posting and closing dates, employer and place", async () => {
  const l = (await lib()).jobPostingLabels(job()) as Record<string, any>;
  assert.equal(l["@type"], "JobPosting");
  assert.equal(l.title, "Data Engineer");
  assert.equal(l.datePosted, "2026-12-08");
  assert.equal(l.validThrough, "2027-01-07T23:59:59+00:00");
  assert.deepEqual(l.hiringOrganization.name, "The Zesty Solutions");
  assert.deepEqual(l.jobLocation.address, { "@type": "PostalAddress", addressLocality: "Lahore", addressCountry: "PK" });
  assert.match(l.description, /<p>Key requirements: Python &amp; SQL<\/p>/);
});

test("labels: what the job does not state is left out, and a staff-only line never leaks", async () => {
  const l = (await lib()).jobPostingLabels(job()) as Record<string, any>;
  for (const k of ["baseSalary", "employmentType", "jobLocationType", "applicantLocationRequirements"]) assert.ok(!(k in l), `${k} must not be invented`);
  assert.ok(!JSON.stringify(l).includes("secret-note"));
  const odd = (await lib()).jobPostingLabels(job({ description: "Pay: good, monthly" })) as Record<string, any>;
  assert.ok(!("baseSalary" in odd), "a pay text without figures gives no salary");
  assert.equal((await lib()).jobPostingLabels(job({ location: "On-site, somewhere" })), null, "a place we cannot name gives no label");
  assert.equal((await lib()).jobPostingLabels(job({ publishedAt: null })), null);
});

test("labels: a client is never named; a remote job names only the places its own text gives", async () => {
  const { jobPostingLabels } = await lib();
  const l = jobPostingLabels(job({ employer: "Zesty's client", workMode: "Remote", location: "Remote; candidates in India, Europe, US, UK" })) as Record<string, any>;
  assert.deepEqual(l.hiringOrganization, { "@type": "Organization", name: "confidential" });
  assert.equal(l.jobLocationType, "TELECOMMUTE");
  assert.deepEqual(l.applicantLocationRequirements.map((x: any) => x.name).sort(), ["Europe", "India", "United Kingdom", "United States"]);
  assert.ok(!("jobLocation" in l));
  const bare = jobPostingLabels(job({ workMode: "Remote", location: "Full-time remote" })) as Record<string, any>;
  assert.ok(!("applicantLocationRequirements" in bare), "no country is stated, so none is written");
  assert.equal(bare.employmentType, "FULL_TIME");
});

test("labels: pay and job type only as the post states them", async () => {
  const { jobPostingLabels } = await lib();
  const l = jobPostingLabels(job({ title: "Support Specialist (part-time)", workMode: "Remote", location: "Remote, US-based candidates only", description: "Pay: $15–30/hour" })) as Record<string, any>;
  assert.equal(l.employmentType, "PART_TIME");
  assert.deepEqual(l.baseSalary, { "@type": "MonetaryAmount", currency: "USD", value: { "@type": "QuantitativeValue", minValue: 15, maxValue: 30, unitText: "HOUR" } });
  assert.equal((jobPostingLabels(job({ title: "Marketing Intern" })) as Record<string, any>).employmentType, "INTERN");
});

test("labels: the Organization uses the site's own details, on every public page; every job page prints its label", async () => {
  const { organizationLabels, labelText } = await lib();
  const site = await import("../../src/lib/site.ts");
  const o = organizationLabels() as Record<string, any>;
  assert.equal(o["@type"], "Organization");
  assert.equal(o.name, site.COMPANY_NAME);
  assert.equal(o.url, site.SITE_URL);
  assert.equal(`${o.address.streetAddress}, ${o.address.addressLocality}, Pakistan`, site.OFFICE_ADDRESS);
  assert.equal(o.telephone, site.PHONE.replace(/\s/g, ""));
  assert.ok(readFileSync(join(ROOT, "public", new URL(o.logo).pathname)).length > 0, "the logo file exists");
  assert.match(read("src/components/site/SiteHeader.tsx"), /<Labels data=\{organizationLabels\(\)\} \/>/);
  assert.match(read("src/app/jobs/[id]/page.tsx"), /<Labels data=\{jobPostingLabels\(job\)\} \/>/);
  assert.ok(!labelText({ a: "</script><b>" }).includes("<"), "no text can close the script tag");
});

test("titles: every job page title is 10 to 70 characters and keeps the job's name", async () => {
  const { jobPageTitle } = await lib();
  const len = (s: string) => s.replace(/&/g, "&amp;").length;
  assert.equal(jobPageTitle("Marketing Intern"), "Marketing Intern — The Zesty Solutions");
  assert.equal(jobPageTitle("Technical Project Manager (AI / ML / Data projects)"), "Technical Project Manager (AI / ML / Data projects) — Zesty");
  assert.equal(jobPageTitle("Business Operations Specialist — Marketing & Branch Support (part-time)"), "Business Operations Specialist (part-time) — The Zesty Solutions");
  for (const t of ["QA", "A very long job title without any subtitle that goes on and on and on for far too long", "x".repeat(200)]) assert.ok(len(jobPageTitle(t)) >= 10 && len(jobPageTitle(t)) <= 70, jobPageTitle(t));
  assert.match(read("src/app/jobs/[id]/page.tsx"), /title: jobPageTitle\(job\.title\)/);
});

test("headings: /live-job-market has one main heading; the home page's section keeps its second-level one", async () => {
  const { LiveMarket } = await import("../../src/components/site/LiveMarket.tsx");
  const count = (full: boolean) => (renderToStaticMarkup(createElement(LiveMarket, { market: null, workers: null, full })).match(/<h1[\s>]/g) ?? []).length;
  assert.equal(count(true), 1);
  assert.equal(count(false), 0);
});
