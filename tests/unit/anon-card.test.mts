// RR-434 GATE · the anonymous profile card (src/lib/supply/anon.ts). Fake people only.
//   1. the card never contains the name or handle, an email, a phone number, a link (or an employer, photo: there is no field
//      for them, and anything contact-like in the skills is dropped);
//   2. the card is not offered for a Hacker News worker at "new" or "contacted" (they agreed to nothing yet).
// Proven RED once by scripts/proof/gate-sabotage.mts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { anonCard, canShareCard, type CardWorker } from "../../src/lib/supply/anon.ts";
import { ANON_CARD_LINES } from "../../src/lib/supply/text-rr434.ts";

const base: CardWorker = {
  name: "Fakename Testperson", source: "MANUAL", status: "NEW", category: "Tech & IT", experience: "5 years", country: "Pakistan",
  openTo: ["Remote jobs", "Jobs abroad"], remote: null,
  skills: ["React", "Node.js", "fakename.dev", "mail fake@example.com", "+92 300 0000000", "https://github.com/fakename", "Testperson Labs", "PostgreSQL", "AWS", "Docker", "Kubernetes"], // synthetic-test-data
  email: "fakename@example.com", phone: "+92 300 0000000", link: "https://example.com/fakename", // synthetic-test-data
};

function assertClean(card: string, w: CardWorker) {
  const low = card.toLowerCase();
  for (const part of w.name.toLowerCase().split(/\s+/)) assert.ok(!low.includes(part), `the name part «${part}» is in the card`);
  assert.ok(!/@/.test(card), "an email-like text is in the card");
  assert.ok(!/https?:|www\.|\.(com|dev|io|net|org|pk)\b/i.test(card), "a link is in the card");
  assert.ok(!/\+?\d[\d ()-]{6,}\d/.test(card), "a phone-like number is in the card");
  for (const c of [w.email, w.phone, w.link]) if (c) assert.ok(!low.includes(c.toLowerCase()), `a contact is in the card: ${c}`);
}

test("the card is the owner's text, filled from the record, with no name, contact or link", () => {
  const card = anonCard(base);
  assert.ok(card);
  assertClean(card!, base);
  const lines = card!.split("\n");
  assert.equal(lines.length, ANON_CARD_LINES.length);
  assert.equal(lines[0], "Candidate available — Tech & IT");
  assert.equal(lines[1], "• 5 years of experience");
  assert.equal(lines[2], "• Based in Pakistan; open to remote / relocation");
  assert.equal(lines[3], "• Skills: React, Node.js, PostgreSQL, AWS, Docker, Kubernetes");
  assert.equal(lines[4], ANON_CARD_LINES[4]);
});

test("a skill that is the person's name or a contact never reaches the card, for every source that may be shared", () => {
  for (const source of ["APPLY", "MANUAL", "HACKER_NEWS"] as const) {
    const w = { ...base, source, status: "REPLIED", name: "throwaway_handle42", skills: ["throwaway_handle42", "go", "t.me/somebody", "Rust"] };
    const card = anonCard(w)!;
    assertClean(card, w);
    assert.match(card, /Skills: go, Rust$/m);
  }
});

test("missing details stay as [brackets] for Saniha to fill; local-only workers say so", () => {
  const card = anonCard({ ...base, experience: null, country: "", skills: [], openTo: ["Jobs in Pakistan"] })!;
  assert.match(card, /\[Years\] years of experience/);
  assert.match(card, /Based in \[Country\]; open to local only/);
  assert.match(card, /Skills: \[up to 6 skills\]/);
});

test("NOT offered for a Hacker News worker at new or contacted; offered once they replied, and for Apply-form and Manual workers", () => {
  for (const status of ["NEW", "CONTACTED"]) {
    assert.equal(canShareCard({ source: "HACKER_NEWS", status }), false, status);
    assert.equal(anonCard({ ...base, source: "HACKER_NEWS", status }), null, status);
  }
  assert.equal(canShareCard({ source: "HACKER_NEWS", status: "NOT_INTERESTED" }), false);
  for (const status of ["REPLIED", "SHORTLISTED", "PLACED"]) assert.equal(canShareCard({ source: "HACKER_NEWS", status }), true, status);
  for (const status of ["NEW", "CONTACTED", "REPLIED"]) {
    assert.equal(canShareCard({ source: "APPLY", status }), true);
    assert.equal(canShareCard({ source: "MANUAL", status }), true);
  }
});
