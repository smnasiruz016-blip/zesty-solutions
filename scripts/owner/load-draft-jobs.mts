// OWNER ONLY · RR-432a · load Saniha's jobs (from her own LinkedIn posts) as DRAFT jobs. The jobs file stays OUTSIDE this public
// repository (it holds contact details): give its path with --file.
//   Dry run (default):  npx.cmd tsx scripts/owner/load-draft-jobs.mts --file C:\Projects\_handoffs\Zesty_Jobs_from_LinkedIn_2026-12-04.md
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/load-draft-jobs.mts --file <same> --confirm
// Every job is a DRAFT with NO closing date: none is public. Saniha confirms it is still open, adds its closing date and presses
// Publish; Publish refuses a job without a closing date (scripts/gates/publish-gate.mts). Re-runnable: a job already loaded
// (its "Source ref" line) is left as it is.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { openOwnerDb, safeError } from "./owner-cli.mts";
import { loadDraftJobs, parseJobsMarkdown } from "./owner-loads.mts";
import { arg } from "./prompt.mts";

const file = arg(process.argv.slice(2), "file");
if (!file) {
  console.error("Usage: npx.cmd tsx scripts/owner/load-draft-jobs.mts --file <jobs .md> [--confirm]");
  process.exit(1);
}
const rows = parseJobsMarkdown(readFileSync(file, "utf8"));
const tag = basename(file).replace(/\.md$/i, "");
const { db, write } = await openOwnerDb();
let code = 0;
try {
  const r = await loadDraftJobs(db, rows, tag, write);
  console.log(`Jobs in the file: ${rows.length}`);
  console.log(`${write ? "Added as DRAFT" : "Would add as DRAFT"}: ${r.added.length}${r.added.length ? ` (${r.added.join("; ")})` : ""}`);
  console.log(`Already loaded (left as they are): ${r.existing.length}`);
  const st = await db.job.groupBy({ by: ["status"], _count: true });
  console.log(`Jobs in the database now: ${st.map((x) => `${x.status} ${x._count}`).join(" · ") || "none"}`);
  if (!write && r.added.length) console.log(`\nDry run done. To load them:\n  $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/load-draft-jobs.mts --file "${file}" --confirm`);
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code; // not process.exit(): on Windows that can abort while the prompt's stdin is closing
