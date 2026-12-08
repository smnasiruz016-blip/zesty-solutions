// RR-432a · PUBLISH GATE: no job reaches the public site without a closing date.
//   1. The admin's Publish action (publishJobAction) asks src/lib/job-publish.ts publishProblem() and stops on its answer
//      BEFORE it saves anything;
//   2. publishProblem() refuses a job without a closing date (the behaviour itself: tests/unit/job-publish.test.mts);
//   3. nothing else in the code — src/ and the owner scripts — ever writes the status PUBLISHED (a loader, a seed, raw SQL);
//   4. the owner's job loader creates DRAFT jobs with no closing date only.
//   5. RR-436: the owner's publishOne (scripts/owner/rr436-jobs.mts) asks the same rule and stops before it saves.
//   6. RR-436 fix (owner, 8 Dec 2026): a job shown as "Zesty's client" may not contain an email address or an outside link.
//      The rule (clientContactProblem) is part of publishProblem; the admin's Save asks it before it saves; the owner's publishOne
//      gives it the employer and the text; the owner's fix script asks it before each save. (Behaviour: tests/unit/job-publish.test.mts.)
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

// 3 · the only writes of PUBLISHED are Publish (1) and the owner's RR-436 publishOne (1b)
// RR-436: a write is also a one-line update/create whose data sets the status (before, a line that also held "where:" was
// skipped, so `update({ where: …, data: { status: "PUBLISHED" } })` written anywhere else would have passed — the RR-436 report
// records this hole, now closed and proven RED by the gate sabotage).
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(m?[jt]sx?)$/.test(f) ? [p] : []; });
// 1b · the owner's RR-436 publishing step asks the same rule and stops on its answer before it saves
const OWNER_PUBLISH = "scripts/owner/rr436-jobs.mts";
const owner = read(OWNER_PUBLISH);
const oStart = owner.indexOf("export async function publishOne(");
const oBody = oStart < 0 ? "" : owner.slice(oStart);
{
  const ask = oBody.search(/publishProblem\(/);
  const stop = oBody.search(/if \(problem\) return problem;/);
  const save = oBody.search(/db\.job\.update\(/);
  if (!oBody) v.push(`${OWNER_PUBLISH}: publishOne is gone`);
  else if (ask < 0 || stop < 0 || save < 0 || save < ask || save < stop) v.push(`${OWNER_PUBLISH}: publishOne saves the job before the publish rule is asked and obeyed`);
}
for (const file of [...walk(join(ROOT, "src")), ...walk(join(ROOT, "scripts", "owner"))]) {
  const r = rel(file);
  read(r).split(/\r?\n/).forEach((line, i) => {
    const oneLineWrite = /\b(update|updateMany|create|createMany|upsert)\(/.test(line) && /\bdata\s*:\s*\{[^}]*\bstatus\s*:\s*["'`]PUBLISHED/.test(line);
    const writes = oneLineWrite || (/["'`]PUBLISHED["'`]/.test(line) && !/\bwhere\s*:/.test(line) && !/\bcount\(|findMany|findFirst|===|!==|\?\s*"/.test(line));
    const sql = /\$(executeRaw|queryRaw)/.test(line) && /PUBLISHED/i.test(line);
    // the allowed writes: the save at the end of publishJobAction, after the rule (checked in 1), and publishOne's (1b)
    if (r === "src/app/admin/_actions/radar.ts" && body.includes(line) && /prisma\.job\.update\(.*status: "PUBLISHED"/.test(line)) return;
    if (r === OWNER_PUBLISH && oBody.includes(line) && /db\.job\.update\(.*status: "PUBLISHED"/.test(line)) return;
    if (writes || sql) v.push(`${r}:${i + 1}: writes the job status PUBLISHED — only the Publish action (and the owner's RR-436 publishOne) may, after the publish rule`);
  });
}

// 4 · the owner's loader makes drafts with no closing date
const loader = read("scripts/owner/owner-loads.mts");
const create = loader.slice(loader.indexOf("db.job.create("), loader.indexOf("db.job.create(") + 400);
if (!/status: "DRAFT"/.test(create) || !/closingDate: null/.test(create)) v.push("scripts/owner/owner-loads.mts: the job loader must create DRAFT jobs with no closing date");

// 6 · a «Zesty's client» job never carries the client's contact
const fnAt = (src: string, name: string) => { const i = src.indexOf(name); if (i < 0) return ""; const j = src.indexOf("\nexport ", i + 10); return src.slice(i, j > 0 ? j : undefined); };
const publishFn = fnAt(rule, "export function publishProblem(");
if (!/const contact = clientContactProblem\(job\);\s*\n\s*if \(contact\) return contact;/.test(publishFn)) v.push("src/lib/job-publish.ts: publishProblem() does not refuse a «Zesty's client» job with an email address or an outside link (clientContactProblem)");
const clientFn = fnAt(rule, "export function clientContactProblem(");
if (!/text\.match\(EMAIL\)/.test(clientFn) || !/text\.match\(LINK\)/.test(clientFn) || !/job\.description/.test(clientFn)) v.push("src/lib/job-publish.ts: clientContactProblem() must look for an email AND an outside link in the job's text");
const saveFn = fnAt(actions, "export async function saveJobAction(");
{
  const ask = saveFn.search(/clientContactProblem\(data\)/), stop = saveFn.search(/if \(contact\) back\(/), save = saveFn.search(/prisma\.job\.update/);
  if (ask < 0 || stop < 0 || save < 0 || save < ask || save < stop) v.push("src/app/admin/_actions/radar.ts: Save does not refuse a «Zesty's client» job with an email or an outside link before it saves");
}
const ownerPub = read(OWNER_PUBLISH);
if (!/publishProblem\(\{[^}]*employer: plan\.employer[^}]*description: plan\.description[^}]*\}/.test(ownerPub)) v.push(`${OWNER_PUBLISH}: publishOne does not give the publish rule the employer and the text (a client's contact would slip through)`);
const FIX = "scripts/owner/fix-rr436-client-jobs.mts";
{
  const fix = read(FIX);
  const ask = fix.search(/const after = clientContactProblem\(next\);/), stop = fix.search(/if \(after\) \{[^\n]*continue; \}/), save = fix.search(/db\.job\.update\(/);
  if (ask < 0 || stop < 0 || save < 0 || save < ask || save < stop) v.push(`${FIX}: the fix does not ask clientContactProblem() and stop on its answer before it saves`);
}

if (v.length) {
  console.error(`\n✗ PUBLISH GATE FAILED — ${v.length} problem(s):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log("✓ PUBLISH GATE: Publish asks the publish rule before it saves, the rule refuses a job without a closing date, nothing else writes PUBLISHED, the owner's loader makes drafts only, and a «Zesty's client» job can never be published or saved with an email address or an outside link.");
