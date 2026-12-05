// RR-431 · RADAR ISOLATION GATE — CHANGED DELIBERATELY BY RR-433 (owner decision 5 Dec 2026: radar openings are real jobs and are
// shown publicly as "Jobs worldwide", clearly labelled as the companies' own jobs).
// Before RR-433 no radar data could reach a public page. Now exactly ONE door may pass radar data, and only these fields:
//   src/lib/public-worldwide.ts — open openings from the companies' own boards (source BOARD, closedAt null), per opening ONLY
//   title, company name, city/country, category and the company's own link (plus country/remote/firstSeenAt/baseline, which
//   it only COUNTS for the "Live job market" numbers). And ONE door may pass worker numbers, counts only:
//   src/lib/public-stats.ts — count()/groupBy() of the candidate tables, never a row.
// The gate follows every import from every public page and route (all of src/app except the admin, the admin API and the
// cron routes) and FAILS when anything they reach:
//   - imports admin code (src/app/admin/*), the supply code (src/lib/supply/* except its text constants), or radar code other
//     than the two pure helpers (category.ts, country-name.ts — no database);
//   - touches a radar, worker or admin table (opening / company / fetchRun / setting / worker / hnSeen / adminUser /
//     adminSession / adminInvite) or raw SQL — outside the two doors and their own tables;
//   - in public-worldwide.ts: selects any other opening or company field (summary = the description, sourceNote = Saniha's
//     notes, the company's sales status, notes…), uses include (all fields), drops the BOARD / still-open filters, or hands a
//     page any field beyond title, company, place, country, category, url;
//   - in public-stats.ts: reads a candidate table other than by count()/groupBy(), or drops the "25 or more" threshold;
//   - shows "Jobs worldwide" on a page that is indexable, or lists it in the sitemap.
// And it still checks that public-jobs.ts reads only published jobs with a closing date that has not passed.
//   tsx scripts/gates/radar-isolation-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8");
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
/** the code without comments, so a comment can neither hide nor fake a rule */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const WORLDWIDE = "src/lib/public-worldwide.ts";
const STATS = "src/lib/public-stats.ts";
const PURE_RADAR = new Set(["src/lib/radar/category.ts", "src/lib/radar/country-name.ts", "src/lib/radar/open.ts"]); // RR-435: open.ts = the "open" rule (constants and dates only)
const PURE_SUPPLY = new Set(["src/lib/supply/text.ts", "src/lib/supply/text-rr434.ts"]); // RR-434: the referral line's text only
const DOOR_TABLES: Record<string, Set<string>> = { [WORLDWIDE]: new Set(["opening"]), [STATS]: new Set(["application", "worker"]) };
const PRIVATE_TABLE = /\bprisma\s*\.\s*(opening|company|fetchRun|setting|worker|hnSeen|adminUser|adminSession|adminInvite)\b|\$queryRaw|\$executeRaw/g;

const seen = new Map<string, string>(); // file → the public entry that reaches it
const queue = entries.map((e) => [e, rel(e)] as const);
while (queue.length) {
  const [file, via] = queue.shift()!;
  const r = rel(file);
  if (seen.has(r)) continue;
  seen.set(r, via);
  if (r.startsWith("src/lib/radar/") && !PURE_RADAR.has(r)) v.push(`${via} reaches ${r}: a public page must never read the radar (only the pure helpers category.ts, country-name.ts and open.ts)`);
  if (r.startsWith("src/lib/supply/") && !PURE_SUPPLY.has(r)) v.push(`${via} reaches ${r}: a public page must never reach the workers (only the text constants)`);
  if (r.startsWith("src/app/admin/")) v.push(`${via} reaches ${r}: a public page must never import admin code`);
  const src = readFileSync(file, "utf8");
  if ((PURE_RADAR.has(r) || PURE_SUPPLY.has(r)) && /prisma|@\/lib\/radar\/(?!category|country-name|open)|fetch\(/.test(code(src))) v.push(`${r}: a helper public pages may use must stay pure (no database, no network)`);
  code(src).split(/\r?\n/).forEach((l, i) => {
    for (const m of l.matchAll(PRIVATE_TABLE)) {
      const table = m[1];
      if (table && DOOR_TABLES[r]?.has(table)) continue;
      v.push(`${r}:${i + 1} (reached from ${via}): reads a radar/worker/admin table or raw SQL — public pages read radar openings only through ${WORLDWIDE} and worker numbers only through ${STATS}`);
    }
  });
  // import … from "x" · export … from "x" · import "x" (side effects only) · import("x") · require("x")
  for (const m of src.matchAll(/(?:import|export)[^"'`;]*?from\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)|\brequire\(\s*["']([^"']+)["']\s*\)/g)) {
    const to = resolve(file, m[1] ?? m[2] ?? m[3] ?? m[4]);
    if (to && to !== proxy) queue.push([to, via]);
  }
}

// ── door 1: Zesty's own jobs — published, not past their closing date ─────────────────────────────────────────────────────
const pj = code(read("src/lib/public-jobs.ts"));
const tables = [...pj.matchAll(/\bprisma\s*\.\s*(\w+)/g)].map((m) => m[1]);
if (tables.some((t) => t !== "job")) v.push(`src/lib/public-jobs.ts reads ${[...new Set(tables)].join(", ")} — it may read the Job table only`);
const queries = [...pj.matchAll(/\bprisma\s*\.\s*job\s*\.\s*\w+\(\s*\{\s*where:\s*\{([^}]*\{[^}]*\}[^}]*|[^}]*)\}/g)].map((m) => m[1]);
if (queries.length !== (pj.match(/\bprisma\s*\.\s*job\s*\./g) ?? []).length) v.push("src/lib/public-jobs.ts: a job query without a where filter this gate can read");
if (!queries.length || queries.some((w) => !/status:\s*"PUBLISHED"/.test(w))) v.push("src/lib/public-jobs.ts does not limit jobs to status PUBLISHED");
if (!queries.length || queries.some((w) => !/closingDate:\s*\{\s*gte:/.test(w))) v.push("src/lib/public-jobs.ts does not drop jobs past their closing date");
if (!seen.has("src/lib/public-jobs.ts")) v.push("the public home page does not read its jobs through src/lib/public-jobs.ts");

// ── door 2: radar openings — only the allowed fields ──────────────────────────────────────────────────────────────────────
/** the text of the {…} that starts at index i (balanced braces) */
const block = (s: string, i: number) => { let d = 0; for (let j = i; j < s.length; j++) { if (s[j] === "{") d++; else if (s[j] === "}" && --d === 0) return s.slice(i, j + 1); } return ""; };
/** the top-level keys of an object literal's text */
const keys = (obj: string) => { const out: string[] = []; let d = 0; let tok = ""; for (const ch of obj.slice(1, -1)) { if ("{[(".includes(ch)) d++; else if ("}])".includes(ch)) d--; if (d === 0 && ch === ",") { out.push(tok); tok = ""; } else tok += ch; } out.push(tok); return out.map((t) => t.trim().split(":")[0].trim()).filter(Boolean); };
const OPENING_FIELDS = new Set(["title", "url", "location", "country", "remote", "firstSeenAt", "baseline", "company"]);
const COMPANY_FIELDS = new Set(["name", "country"]);
const PAGE_FIELDS = new Set(["title", "company", "place", "country", "category", "url"]);
if (!existsSync(join(ROOT, WORLDWIDE))) v.push(`${WORLDWIDE} is gone`);
else {
  const ww = code(read(WORLDWIDE));
  const wTables = new Set([...ww.matchAll(/\bprisma\s*\.\s*(\w+)/g)].map((m) => m[1]));
  if ([...wTables].some((t) => t !== "opening")) v.push(`${WORLDWIDE} reads ${[...wTables].join(", ")} — it may read the Opening table only (its company through a select)`);
  if (/\binclude\s*:/.test(ww)) v.push(`${WORLDWIDE}: include reads every field — name each allowed field in a select`);
  const calls = [...ww.matchAll(/\bprisma\s*\.\s*opening\s*\.\s*\w+\(/g)];
  if (!calls.length) v.push(`${WORLDWIDE}: no opening query found`);
  for (const c of calls) {
    const arg = block(ww, ww.indexOf("{", c.index!));
    const where = /\bwhere\s*:\s*\{/.exec(arg);
    const w = where ? block(arg, where.index + where[0].length - 1) : "";
    if (!/source:\s*"BOARD"/.test(w)) v.push(`${WORLDWIDE}: an opening query without source: "BOARD" — manual leads (Saniha's own notes) would go public`);
    if (!/closedAt:\s*null/.test(w)) v.push(`${WORLDWIDE}: an opening query without closedAt: null — closed openings would stay public`);
    if (!/lastSeenAt:\s*\{\s*gte:\s*staleBefore\(/.test(w)) v.push(`${WORLDWIDE}: an opening query without lastSeenAt: { gte: staleBefore(now) } — an opening not seen for 7 days would stay public (RR-435)`);
    const sel = /\bselect\s*:\s*\{/.exec(arg.replace(w, ""));
    const s = sel ? block(arg.replace(w, ""), sel.index + sel[0].length - 1) : "";
    if (!s) { v.push(`${WORLDWIDE}: an opening query without a select naming its fields`); continue; }
    for (const k of keys(s)) if (!OPENING_FIELDS.has(k)) v.push(`${WORLDWIDE}: selects the opening field «${k}» — only ${[...OPENING_FIELDS].join(", ")} may leave the radar`);
    const cm = /\bcompany\s*:\s*\{\s*select\s*:\s*\{/.exec(s);
    if (/\bcompany\s*:/.test(s) && !cm) v.push(`${WORLDWIDE}: the company must be read through a select of its allowed fields`);
    if (cm) for (const k of keys(block(s, cm.index + cm[0].length - 1))) if (!COMPANY_FIELDS.has(k)) v.push(`${WORLDWIDE}: selects the company field «${k}» — only its name and country may leave the radar (never its sales status or notes)`);
  }
  const t = /export type PublicOpening\s*=\s*\{/.exec(ww);
  if (!t) v.push(`${WORLDWIDE}: the PublicOpening type (what a page receives) is gone`);
  else for (const k of keys(block(ww, t.index + t[0].length - 1))) if (!PAGE_FIELDS.has(k)) v.push(`${WORLDWIDE}: hands a page the field «${k}» — a public opening shows only ${[...PAGE_FIELDS].join(", ")}`);
  if (/\b(summary|sourceNote|notes|description|externalId|status)\b/.test(ww)) v.push(`${WORLDWIDE}: names a private radar field (summary/description, sourceNote, notes, status, externalId)`);
}

// ── door 3: worker numbers — counts only, and none below 25 ───────────────────────────────────────────────────────────────
if (!existsSync(join(ROOT, STATS))) v.push(`${STATS} is gone`);
else {
  const st = code(read(STATS));
  for (const m of st.matchAll(/\bprisma\s*\.\s*(\w+)\s*\.\s*(\w+)\(/g)) {
    if (!["application", "worker"].includes(m[1])) v.push(`${STATS}: reads ${m[1]} — only the candidate tables, counted`);
    else if (!["count", "groupBy"].includes(m[2])) v.push(`${STATS}: prisma.${m[1]}.${m[2]}() reads rows — public numbers come from count()/groupBy() only`);
  }
  if (!/export const MIN_WORKERS_SHOWN = 25;/.test(st) || !/if \(total < MIN_WORKERS_SHOWN\) return null;/.test(st)) v.push(`${STATS}: the worker numbers must stay hidden below 25 (MIN_WORKERS_SHOWN = 25; return null below it)`);
}

// ── "Jobs worldwide" is never indexed and never in the sitemap ────────────────────────────────────────────────────────────
// a page that LISTS openings (not just their counts): it prints the link-out button or walks the list
const LISTS = /WORLDWIDE\.button|\.openings\s*(\?\?|\.\s*(map|filter|slice|forEach|find))/;
const wwPages = walk(join(ROOT, "src", "app")).map(rel).filter((r) => !isPrivate(r) && /\.tsx?$/.test(r) && LISTS.test(code(read(r))));
if (!wwPages.includes("src/app/jobs-worldwide/page.tsx")) v.push("src/app/jobs-worldwide/page.tsx no longer lists the openings with «Apply on company site»");
if (!/WORLDWIDE\.label/.test(read("src/app/jobs-worldwide/page.tsx"))) v.push("src/app/jobs-worldwide/page.tsx: the label at the top (WORLDWIDE.label) is gone");
for (const r of wwPages) {
  const s = code(read(r));
  if (!/robots:\s*\{\s*index:\s*false/.test(s)) v.push(`${r}: shows Jobs worldwide but is not noindex (metadata robots: { index: false … })`);
}
if (!/source:\s*"\/jobs-worldwide[^"]*"[\s\S]{0,200}X-Robots-Tag", value: "noindex/.test(read("next.config.ts"))) v.push("next.config.ts: /jobs-worldwide must send X-Robots-Tag: noindex");
if (!existsSync(join(ROOT, "src/app/sitemap.ts"))) v.push("src/app/sitemap.ts is gone");
else if (/jobs-worldwide|public-worldwide/.test(code(read("src/app/sitemap.ts")))) v.push("src/app/sitemap.ts lists Jobs worldwide — those pages are never in the sitemap");

if (v.length) {
  console.error(`\n✗ RADAR ISOLATION GATE FAILED — ${v.length} problem(s):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ RADAR ISOLATION GATE (RR-433 rule): ${entries.length} public pages/routes and ${seen.size} files they reach — radar openings reach them only through ${WORLDWIDE} (title, company, place, country, category, link; open board jobs only), worker numbers only as counts through ${STATS} (none below 25), no admin data; Jobs worldwide is noindex and not in the sitemap; Zesty jobs only published and not past closing.`);
