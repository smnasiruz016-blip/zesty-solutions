// RR-431 · RADAR ISOLATION GATE (spec §5: "Radar openings are never shown on the public site as Zesty jobs").
// A public page may show jobs ONLY through src/lib/public-jobs.ts, which reads published, not-yet-closed jobs from the Job table.
// The gate follows every import from every public page and route (all of src/app except the admin, the admin API and the
// cron route) and fails when anything reachable:
//   - imports the radar (src/lib/radar/*) or the admin (src/app/admin/*);
//   - touches a radar or admin table (prisma.opening / company / fetchRun / setting / adminUser / adminSession / adminInvite);
// and it checks that public-jobs.ts itself reads only published jobs with a closing date that has not passed.
//   tsx scripts/gates/radar-isolation-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const v: string[] = [];

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mts)$/.test(f) ? [p] : [];
  });

const isPrivate = (r: string) => r.startsWith("src/app/admin/") || r.startsWith("src/app/api/admin/") || r.startsWith("src/app/api/cron/");
const entries = walk(join(ROOT, "src", "app")).filter((p) => !isPrivate(rel(p)));
const proxy = join(ROOT, "src", "proxy.ts");

function resolve(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(ROOT, "src", spec.slice(2));
  else if (spec.startsWith(".")) base = join(dirname(from), spec);
  else return null; // a package
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}.mts`, join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}

const RADAR_TABLE = /\bprisma\s*\.\s*(opening|company|fetchRun|setting|adminUser|adminSession|adminInvite)\b|\$queryRaw|\$executeRaw/;
const seen = new Map<string, string>(); // file → the public entry that reaches it
const queue = entries.map((e) => [e, rel(e)] as const);
while (queue.length) {
  const [file, via] = queue.shift()!;
  const r = rel(file);
  if (seen.has(r)) continue;
  seen.set(r, via);
  if (r.startsWith("src/lib/radar/")) v.push(`${via} reaches ${r}: a public page must never read the radar`);
  if (r.startsWith("src/app/admin/")) v.push(`${via} reaches ${r}: a public page must never import admin code`);
  const src = readFileSync(file, "utf8");
  src.split(/\r?\n/).forEach((l, i) => { if (RADAR_TABLE.test(l)) v.push(`${r}:${i + 1} (reached from ${via}): reads a radar/admin table or raw SQL — public pages read jobs only through src/lib/public-jobs.ts`); });
  // import … from "x" · export … from "x" · import "x" (side effects only) · import("x") · require("x")
  for (const m of src.matchAll(/(?:import|export)[^"'`;]*?from\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)|\brequire\(\s*["']([^"']+)["']\s*\)/g)) {
    const to = resolve(file, m[1] ?? m[2] ?? m[3] ?? m[4]);
    if (to && to !== proxy) queue.push([to, via]);
  }
}

// the one door: published jobs, not past their closing date
const pj = readFileSync(join(ROOT, "src", "lib", "public-jobs.ts"), "utf8");
const tables = [...pj.matchAll(/\bprisma\s*\.\s*(\w+)/g)].map((m) => m[1]);
if (tables.some((t) => t !== "job")) v.push(`src/lib/public-jobs.ts reads ${[...new Set(tables)].join(", ")} — it may read the Job table only`);
// RR-432: EVERY job query in the file (the list and the one job the candidate form fills in), not just one of them
const queries = [...pj.matchAll(/\bprisma\s*\.\s*job\s*\.\s*\w+\(\s*\{\s*where:\s*\{([^}]*\{[^}]*\}[^}]*|[^}]*)\}/g)].map((m) => m[1]);
if (queries.length !== (pj.match(/\bprisma\s*\.\s*job\s*\./g) ?? []).length) v.push("src/lib/public-jobs.ts: a job query without a where filter this gate can read");
if (!queries.length || queries.some((w) => !/status:\s*"PUBLISHED"/.test(w))) v.push("src/lib/public-jobs.ts does not limit jobs to status PUBLISHED");
if (!queries.length || queries.some((w) => !/closingDate:\s*\{\s*gte:/.test(w))) v.push("src/lib/public-jobs.ts does not drop jobs past their closing date");
if (!seen.has("src/lib/public-jobs.ts")) v.push("the public home page does not read its jobs through src/lib/public-jobs.ts");

if (v.length) {
  console.error(`\n✗ RADAR ISOLATION GATE FAILED — ${v.length} problem(s):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ RADAR ISOLATION GATE: ${entries.length} public pages/routes and ${seen.size} files they reach — none reads the radar or the admin; public jobs come only from published, not-yet-closed jobs.`);
