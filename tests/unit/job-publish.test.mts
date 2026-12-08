// RR-432a · the publish rule (src/lib/job-publish.ts): no job goes public without a closing date that has not passed.
// Proven RED once by scripts/proof/gate-sabotage.mts (the closing-date check removed → this test fails).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIENT_EMPLOYER, CLIENT_HOW_TO_APPLY, clientContactProblem, publishProblem } from "../../src/lib/job-publish.ts";

const now = new Date("2026-12-05T10:00:00Z");
const job = { title: "Data Engineer", location: "Lahore, Pakistan", closingDate: new Date("2026-12-31T00:00:00Z") };

test("publish: a job without a closing date is refused", () => {
  // the exact answer: a missing date must never slip through to another check (null would compare as 0 in «has passed»)
  assert.equal(publishProblem({ ...job, closingDate: null }, true, now), "Every public job needs a closing date: add one, then publish.");
  assert.equal(publishProblem({ ...job, closingDate: new Date("not a date") }, true, now), "Every public job needs a closing date: add one, then publish.");
});

test("publish: a closing date that has passed is refused; today is allowed", () => {
  assert.match(publishProblem({ ...job, closingDate: new Date("2026-12-04T00:00:00Z") }, true, now) ?? "", /not passed/);
  assert.equal(publishProblem({ ...job, closingDate: new Date("2026-12-05T00:00:00Z") }, true, now), null);
});

test("publish: title, location and the employer's confirmation are needed", () => {
  assert.match(publishProblem({ ...job, title: " " }, true, now) ?? "", /Title and location/);
  assert.match(publishProblem({ ...job, location: "" }, true, now) ?? "", /Title and location/);
  assert.match(publishProblem(job, false, now) ?? "", /employer confirmed/);
  assert.equal(publishProblem(job, true, now), null);
});

// RR-436 fix (owner, 8 Dec 2026): a job shown as "Zesty's client" may not contain an email address or an outside link.
const client = { ...job, employer: CLIENT_EMPLOYER };
const how = (text: string) => `Key requirements: React\nHow to apply: ${text}\nSource ref: file#2`;

test("client: an email, a website, a careers page or an lnkd.in link in a client's job is refused", () => {
  for (const bad of ["jane.client@example.test", "https://example.com/jobs", "www.example.com", "careers.example.com", "lnkd.in/abc123", "see example.io"]) {
    assert.match(clientContactProblem({ ...client, description: how(bad) }) ?? "", /may not contain an email address or an outside link/, bad);
    assert.match(publishProblem({ ...client, description: how(bad) }, true, now) ?? "", /may not contain an email address or an outside link/, bad);
  }
  assert.match(clientContactProblem({ ...client, title: "Engineer at example.com", description: how(CLIENT_HOW_TO_APPLY) }) ?? "", /outside link/);
});

test("client: Apply with Zesty passes; Zesty's own jobs keep hiring@thezestysolutions.com", () => {
  assert.equal(clientContactProblem({ ...client, description: how(CLIENT_HOW_TO_APPLY) }), null);
  assert.equal(publishProblem({ ...client, description: how(CLIENT_HOW_TO_APPLY) }, true, now), null);
  assert.equal(clientContactProblem({ ...job, employer: "The Zesty Solutions", description: how("Send your CV to hiring@thezestysolutions.com") }), null);
  assert.equal(CLIENT_HOW_TO_APPLY, "Apply with Zesty using the button on this page.");
  // ordinary words with dots are not links
  assert.equal(clientContactProblem({ ...client, description: how("Node.js, Vue.js and B.Sc. welcome; 3+ yrs. " + CLIENT_HOW_TO_APPLY) }), null);
});
