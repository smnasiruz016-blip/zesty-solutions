// RR-433 · the pure parts of the supply side: matching rules, the contact texts' [brackets], the Hacker News post reader.
// Fake data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fill, mailto, toCompany, toHnWorker, toWorkerAboutJob } from "../../src/lib/supply/contact.ts";
import { deobfuscate, parsePost, plainLines } from "../../src/lib/supply/hn.ts";
import { fits, isGap, supplyDemand, type Demand } from "../../src/lib/supply/match.ts";
import { CONTACT } from "../../src/lib/supply/text.ts";

const job = (over: Partial<Demand> = {}): Demand => ({ key: "opening_x", kind: "opening", title: "React Developer", company: "Example Co", location: "Berlin, Germany", country: "Germany", category: "Tech & IT", remote: false, url: "https://example.test/j/1", ...over });

test("match: same category and same country fits", () => {
  assert.equal(fits({ key: "a", country: "Germany", category: "Tech & IT", openTo: [] }, job()), true);
});
test("match: another category never fits", () => {
  assert.equal(fits({ key: "a", country: "Germany", category: "Marketing", openTo: ["Jobs abroad"] }, job({ remote: true })), false);
});
test("match: another country fits only when the worker is open to abroad, or the job is remote", () => {
  const w = { key: "a", country: "Pakistan", category: "Tech & IT", openTo: ["Jobs in Pakistan"] };
  assert.equal(fits(w, job()), false);
  assert.equal(fits({ ...w, openTo: ["Jobs abroad"] }, job()), true);
  assert.equal(fits(w, job({ remote: true })), true);
});
test("match: a high-demand, low-supply cell needs 10+ openings and under 1 worker per 10", () => {
  assert.equal(isGap(10, 0), true);
  assert.equal(isGap(10, 1), false);
  assert.equal(isGap(9, 0), false);
  assert.equal(isGap(100, 9), true);
  const cells = supplyDemand([job(), job(), job({ country: "Pakistan" })], [{ country: "Pakistan", category: "Tech & IT" }]);
  assert.deepEqual(cells[0], { country: "Germany", category: "Tech & IT", openings: 2, workers: 0, alsoCounted: 0 });
});

test("contact: missing values stay visible as [brackets]", () => {
  assert.equal(fill("Hi [Name], [Job title] at [Company]", { Name: "jdoe", Company: "" }), "Hi jdoe, [Job title] at [Company]");
  const c = toCompany({ title: "QA Engineer", company: "Example Co", location: "Dubai" }, 3);
  assert.equal(c.subject, "Candidates for your QA Engineer role");
  assert.ok(c.body.startsWith("Hi [Name], I'm Saniha from The Zesty Solutions") && c.body.includes("We have 3 candidates"));
  const h = toHnWorker({ name: "fakehandle", email: "fake@example.test", source: "HACKER_NEWS", hnMonth: "December 2026" }, null, "https://x.test/apply");
  assert.equal(h.body, CONTACT.toHnWorker.body.replace("[Name]", "fakehandle").replace("[Month Year]", "December 2026").replace("[Apply link]", "https://x.test/apply"));
  const w = toWorkerAboutJob({ name: "Test Person", email: null, source: "MANUAL", hnMonth: null }, { title: "Nurse", company: "Example Clinic", location: "Doha" });
  assert.equal(w.subject, "A job that may fit you: Nurse");
  assert.match(mailto(w), /^mailto:\?subject=A%20job%20that%20may%20fit%20you%3A%20Nurse&body=Hi%20Test%20Person/);
});

test("hn parse: reads only the listed fields, de-obfuscates the email", () => {
  const html = "Location: Lahore, Pakistan<p>Remote: Yes<p>Willing to relocate: No<p>Technologies: React, Node.js, PostgreSQL<p>R&#x27;esum&#x27;e: <a href=\"https:&#x2F;&#x2F;cv.example.test&#x2F;me\" rel=\"nofollow\">https:&#x2F;&#x2F;cv.example.test&#x2F;me</a><p>Email: fake.person [at] example [dot] test<p>I love building things. SECRET-PROSE";
  const p = parsePost(html);
  assert.deepEqual(p, { location: "Lahore, Pakistan", remote: true, skills: ["React", "Node.js", "PostgreSQL"], email: "fake.person@example.test", link: null });
  assert.equal(deobfuscate("a (at) b (dot) c"), "a@b.c");
  assert.ok(plainLines(html).some((l) => l.includes("https://cv.example.test/me")));
});
test("hn parse: no contact → nothing to keep", () => {
  const p = parsePost("Location: Berlin<p>Remote: no<p>Technologies: Go<p>Email: in my profile");
  assert.equal(p.email, null);
  assert.equal(p.link, null);
  assert.equal(p.remote, false);
});
