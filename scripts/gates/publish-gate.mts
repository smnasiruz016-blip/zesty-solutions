// RR-432a · PUBLISH GATE: no job reaches the public site without a closing date.
//   1. The admin's Publish action (publishJobAction) asks src/lib/job-publish.ts publishProblem() and stops on its answer
//      BEFORE it saves anything;
//   2. publishProblem() refuses a job without a closing date (the behaviour itself: tests/unit/job-publish.test.mts);
//   3. nothing else in the code — src/ and the owner scripts — ever writes the status PUBLISHED (a loader, a seed, raw SQL);
//   4. the owner's job loader creates DRAFT jobs with no closing date only.
// Each is proven RED once by scripts/proof/gate-sabotage.mts.   tsx scripts/gates/publish-gate.mts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8");
const v: string[] = [];

// 1 · Publish asks the rule first
const actions = read("src/app/admin/_actions/radar.ts");
const start = actions.indexOf("export async function publishJobAction(");
const body = start < 0 ? "" : actions.slice(start, actions.indexOf("\nexport ", start + 10) > 0 ? actions.indexOf("\nexport ", start + 10) : undefined);
if (!body) v.push("src/app/admin/_actions/radar.ts: publishJobAction is gone");
else {
  const ask = body.search(/publishProblem\(/);
  const stop = body.search(/if \(problem\) back\(/);
  const save = body.search(/prisma\.job\.update/);
  if (ask < 0 || stop < 0) v.push("src/app/admin/_actions/radar.ts: Publish does not ask publishProblem() and stop on its answer");
  else if (save >= 0 && (save < ask || save < stop)) v.push("src/app/admin/_actions/radar.ts: Publish saves the job before the publish rule is checked");
}

// 2 · the rule names the closing date
const rule = read("src/lib/job-publish.ts");
if (!/^\s*if \(!job\.closingDate\b.*\) return "/m.test(rule)) v.push("src/lib/job-publish.ts: publishProblem() no longer refuses a job without a closing date");

// 3 · the only write of PUBLISHED is in Publish
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(m?[jt]sx?)$/.test(f) ? [p] : []; });
for (const file of [...walk(join(ROOT, "src")), ...walk(join(ROOT, "scripts", "owner"))]) {
  const r = rel(file);
  read(r).split(/\r?\n/).forEach((line, i) => {
    const writes = /["'`]PUBLISHED["'`]/.test(line) && !/\bwhere\s*:/.test(line) && !/\bcount\(|findMany|findFirst|===|!==|\?\s*"/.test(line);
    const sql = /\$(executeRaw|queryRaw)/.test(line) && /PUBLISHED/i.test(line);
    // the one allowed write: the save at the end of publishJobAction, after the rule (checked in 1)
    if (r === "src/app/admin/_actions/radar.ts" && body.includes(line) && /prisma\.job\.update\(.*status: "PUBLISHED"/.test(line)) return;
    if (writes || sql) v.push(`${r}:${i + 1}: writes the job status PUBLISHED — only the Publish action may, after the publish rule`);
  });
}

// 4 · the owner's loader makes drafts with no closing date
const loader = read("scripts/owner/owner-loads.mts");
const create = loader.slice(loader.indexOf("db.job.create("), loader.indexOf("db.job.create(") + 400);
if (!/status: "DRAFT"/.test(create) || !/closingDate: null/.test(create)) v.push("scripts/owner/owner-loads.mts: the job loader must create DRAFT jobs with no closing date");

if (v.length) {
  console.error(`\n✗ PUBLISH GATE FAILED — ${v.length} problem(s):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log("✓ PUBLISH GATE: Publish asks the publish rule before it saves, the rule refuses a job without a closing date, nothing else writes PUBLISHED, and the owner's loader makes drafts only.");
