// OWNER ONLY · RR-436 fix before merge (owner, 8 Dec 2026): the four published jobs shown as "Zesty's client" (#1, #2, #10, #11)
// get "How to apply: Apply with Zesty using the button on this page." and lose every client email, client website and lnkd.in
// link. Only their description changes (status, dates and employer stay). Zesty's own jobs (#3–#9) are not touched.
// Dry run by default; a write needs --confirm AND ZESTY_DB_WRITE=yes. Each new text is checked by the rule
// (src/lib/job-publish.ts clientContactProblem) BEFORE it is saved, and at the end every "Zesty's client" job in the database is
// checked again (read-only census: must be 0).
//   node <pipe_run.mjs> scripts/owner/fix-rr436-client-jobs.mts --file C:\Projects\_handoffs\Zesty_Jobs_from_LinkedIn_2026-12-04.md
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { CLIENT_EMPLOYER, clientContactProblem } from "../../src/lib/job-publish.ts";
import { openOwnerDb, safeError } from "./owner-cli.mts";
import { hasSourceRefLine, parseJobsMarkdown, sourceRef } from "./owner-loads.mts";
import { arg } from "./prompt.mts";
import { CLIENT_ROWS, planJob } from "./rr436-jobs.mts";

const file = arg(process.argv.slice(2), "file");
if (!file) {
  console.error("Usage: … scripts/owner/fix-rr436-client-jobs.mts --file <jobs .md> [--confirm]");
  process.exit(1);
}
const rows = parseJobsMarkdown(readFileSync(file, "utf8"));
const tag = basename(file).replace(/\.md$/i, "");
const { db, write } = await openOwnerDb();
const howLine = (d: string) => d.split("\n").find((l) => /^How to apply:/.test(l)) ?? "(none)";
let code = 0;
try {
  if (rows.length !== 11) throw new Error(`the file has ${rows.length} jobs, not 11`);
  let done = 0;
  for (const r of rows.filter((x) => CLIENT_ROWS.has(x.n))) {
    const plan = planJob(rows, r, tag);
    // the exact source-ref LINE, one row only, with the file's title — "#1" never picks up "#10" or "#11"
    const found = (await db.job.findMany({ where: { description: { contains: sourceRef(tag, r.n) } }, select: { id: true, employer: true, title: true, location: true, description: true, status: true } })).filter((j) => hasSourceRefLine(j.description, tag, r.n));
    if (found.length !== 1) { console.log(`#${r.n} ${r.title}: ${found.length} rows hold this source ref (need exactly 1) — left as it is`); code = 1; continue; }
    const job = found[0];
    if (job.title !== r.title) { console.log(`#${r.n}: the row's title «${job.title}» is not the file's «${r.title}» — left as it is`); code = 1; continue; }
    const before = clientContactProblem(job);
    const next = { employer: job.employer, title: job.title, location: job.location, description: plan.description };
    const after = clientContactProblem(next);
    if (job.employer !== CLIENT_EMPLOYER || plan.employer !== CLIENT_EMPLOYER) { console.log(`#${r.n}: employer is «${job.employer}», not «${CLIENT_EMPLOYER}» — left as it is`); code = 1; continue; }
    if (after) { console.log(`#${r.n} ${r.title}: the new text is REFUSED by the rule: ${after}`); code = 1; continue; }
    console.log(`#${r.n} ${r.title} (${job.status})`);
    console.log(`   before: ${before ? "an email or outside link found (not printed)" : "no email or link"}`);
    console.log(`   after:  clean · ${howLine(plan.description)}`);
    if (job.description === plan.description) { console.log("   already fixed (left as it is)"); continue; }
    if (!write) continue;
    await db.job.update({ where: { id: job.id }, data: { description: plan.description } });
    done++;
  }
  // read-only: each of the 11 rows of the file is exactly one job with the file's title (so no text went to the wrong job)
  let mapped = 0;
  for (const r of rows) {
    const hits = (await db.job.findMany({ where: { description: { contains: sourceRef(tag, r.n) } }, select: { title: true, description: true } })).filter((j) => hasSourceRefLine(j.description, tag, r.n));
    if (hits.length === 1 && hits[0].title === r.title) mapped++;
    else { console.log(`#${r.n}: ${hits.length} row(s) with its source ref${hits[0] ? ` (title «${hits[0].title}»)` : ""} — CHECK`); code = 1; }
  }
  console.log(`Rows of the file matched to exactly one job with the same title: ${mapped}/${rows.length}`);
  // read-only census: every job shown as "Zesty's client", whatever its status
  const all = await db.job.findMany({ where: { employer: CLIENT_EMPLOYER }, select: { title: true, location: true, employer: true, description: true, status: true } });
  const bad = all.filter((j) => clientContactProblem(j));
  console.log(`${write ? `Fixed now: ${done}. ` : "Dry run: nothing written. "}«${CLIENT_EMPLOYER}» jobs in the database: ${all.length} · with an email or outside link: ${bad.length}`);
  if (write && bad.length) code = 1;
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code;
