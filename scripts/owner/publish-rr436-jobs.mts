// OWNER ONLY · RR-436 point 10 · publish Saniha's 11 draft jobs on the public site (owner + Saniha decisions, 8 Dec 2026).
// The jobs file stays OUTSIDE this public repository: give its path with --file. Dry run by default (nothing written); a write
// needs --confirm AND ZESTY_DB_WRITE=yes. Each job: closing date = publish day + 30 days, employer as decided, its own
// requirements and how-to-apply text, pay only where the post stated one. The publish rule is asked before each save.
// Re-runnable: a job already published is left as it is. Newest first on the site: the jobs are published from #11 to #1,
// one after the other, so #1 (the most recent post) is the newest.
//   node <pipe_run.mjs> scripts/owner/publish-rr436-jobs.mts --file C:\Projects\_handoffs\Zesty_Jobs_from_LinkedIn_2026-12-04.md
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { openOwnerDb, safeError } from "./owner-cli.mts";
import { hasSourceRefLine, parseJobsMarkdown, sourceRef } from "./owner-loads.mts";
import { arg } from "./prompt.mts";
import { closingDateFor, planJob, publishOne } from "./rr436-jobs.mts";

const file = arg(process.argv.slice(2), "file");
if (!file) {
  console.error("Usage: … scripts/owner/publish-rr436-jobs.mts --file <jobs .md> [--confirm]");
  process.exit(1);
}
const rows = parseJobsMarkdown(readFileSync(file, "utf8"));
const tag = basename(file).replace(/\.md$/i, "");
const { db, write } = await openOwnerDb();
const day = (d: Date) => d.toISOString().slice(0, 10);
let code = 0;
try {
  if (rows.length !== 11) throw new Error(`the file has ${rows.length} jobs, not 11`);
  console.log(`Jobs in the file: ${rows.length} · closing date if published today: ${day(closingDateFor(new Date()))}`);
  let done = 0;
  for (const r of [...rows].sort((a, b) => b.n - a.n)) {
    const plan = planJob(rows, r, tag);
    // RR-436 fix: the exact source-ref LINE ("#1" must never pick up "#10" or "#11"), exactly one row
    const found = (await db.job.findMany({ where: { description: { contains: sourceRef(tag, r.n) } }, select: { id: true, status: true, location: true, closingDate: true, description: true } })).filter((j) => hasSourceRefLine(j.description, tag, r.n));
    if (found.length > 1) { console.log(`#${r.n} ${r.title}: ${found.length} rows hold this source ref — left as it is`); code = 1; continue; }
    const job = found[0];
    if (!job) { console.log(`#${r.n} ${r.title}: NOT IN THE DATABASE (load the drafts first)`); code = 1; continue; }
    if (job.status === "PUBLISHED") { console.log(`#${r.n} ${r.title}: already published, closes ${job.closingDate ? day(job.closingDate) : "?"} (left as it is)`); continue; }
    const now = new Date();
    if (!write) { console.log(`#${r.n} ${r.title} · ${plan.employer}${plan.pay ? ` · pay ${plan.pay}` : ""} → would publish, closes ${day(closingDateFor(now))}`); continue; }
    const problem = await publishOne(db, job.id, plan, job.location, now);
    if (problem) { console.log(`#${r.n} ${r.title}: REFUSED by the publish rule: ${problem}`); code = 1; continue; }
    done++;
    console.log(`#${r.n} ${r.title} · ${plan.employer}${plan.pay ? ` · pay ${plan.pay}` : ""} → PUBLISHED, closes ${day(closingDateFor(now))}`);
    await new Promise((res) => setTimeout(res, 20)); // distinct publish moments: newest first on the site
  }
  const st = await db.job.groupBy({ by: ["status"], _count: true });
  console.log(`${write ? `Published now: ${done}. ` : "Dry run: nothing written. "}Jobs in the database: ${st.map((x) => `${x.status} ${x._count}`).join(" · ")}`);
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code; // not process.exit(): on Windows that can abort while the prompt's stdin is closing
