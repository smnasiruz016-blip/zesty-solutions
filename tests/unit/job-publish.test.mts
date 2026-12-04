// RR-432a · the publish rule (src/lib/job-publish.ts): no job goes public without a closing date that has not passed.
// Proven RED once by scripts/proof/gate-sabotage.mts (the closing-date check removed → this test fails).
import { test } from "node:test";
import assert from "node:assert/strict";
import { publishProblem } from "../../src/lib/job-publish.ts";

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
