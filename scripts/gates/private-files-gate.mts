// RR-432 · PRIVATE FILES GATE: a CV is never reachable without admin sign-in, and nothing from a CV reaches a log. Fails when:
//   - any file other than the admin download route reads stored file bytes (prisma.storedFile, or a select/include of a file's data);
//   - the download route does not check the staff session (requireAdminApi + 401), is not a no-store attachment, or the proxy
//     stops covering /api/admin;
//   - files could go public: @vercel/blob or another public store, a write into public/, or a document/image under public/;
//   - the forms' code logs: console.* in src/lib/intake, src/app/api/intake or the form pages (only src/lib/intake/log.ts may, and it
//     prints an error's name and code, never its message);
//   - a stored file is not deleted with its application or request (ON DELETE CASCADE), or the daily cron stops running retention.
//   tsx scripts/gates/private-files-gate.mts
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const src = walk(join(ROOT, "src")).map(rel).filter((f) => /\.(tsx?|mts)$/.test(f));
const v: string[] = [];
const DOWNLOAD = "src/app/api/admin/files/[id]/route.ts";

// 1. one door to the bytes
const BYTES = /\bprisma\s*\.\s*storedFile\b|file\s*:\s*\{\s*select\s*:\s*\{[^}]*\bdata\s*:\s*true|include\s*:\s*\{[^}]*\bfile\s*:\s*true/;
for (const f of src) {
  if (f === DOWNLOAD) continue;
  read(f).split(/\r?\n/).forEach((l, i) => { if (BYTES.test(l)) v.push(`${f}:${i + 1}: reads stored file bytes — only ${DOWNLOAD} (signed-in staff) may`); });
}
const dl = read(DOWNLOAD);
if (!/const me = await requireAdminApi\(\);\s*\n\s*if \(!me\) return NextResponse\.json\([^)]*\{ status: 401 \}\);/.test(dl)) v.push(`${DOWNLOAD}: must check the staff session first (requireAdminApi, 401 without it)`);
if (dl.search(/requireAdminApi\(\)/) > dl.search(/prisma\./)) v.push(`${DOWNLOAD}: reads the database before checking the session`);
if (!/attachment; filename=/.test(dl) || !/private, no-store/.test(dl)) v.push(`${DOWNLOAD}: must answer a no-store attachment (never inline, never cached)`);
if (!/["']\/api\/admin\/:path\*["']/.test(read("src/proxy.ts"))) v.push("src/proxy.ts: must cover /api/admin/:path*");

// 2. nothing public
const pkg = JSON.parse(read("package.json"));
for (const d of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) if (/^(@vercel\/blob|@aws-sdk\/client-s3|cloudinary|uploadthing|firebase)/.test(d)) v.push(`package.json: «${d}» is a file store with public links — CVs stay in the database`);
for (const f of src) {
  const s = read(f);
  if (/@vercel\/blob|from ["']node:fs["']|from ["']fs["']|writeFile(Sync)?\(/.test(s)) v.push(`${f}: writes files or uses a file store — CVs stay in the database (StoredFile)`);
}
const tracked = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "public"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).split("\n").filter(Boolean);
for (const f of tracked) if (/\.(pdf|docx?|jpe?g|png)$/i.test(f) && !/^public\/(images|brand|icons?)\//.test(f)) v.push(`${f}: a document or photo under public/ (outside the site artwork in public/images) is reachable by anyone`);

// 3. no CV content in logs
const FORMS = (f: string) => f.startsWith("src/lib/intake/") || f.startsWith("src/app/api/intake/") || /^src\/app\/(apply|request-talent|my-application)\//.test(f) || f === DOWNLOAD;
for (const f of src.filter(FORMS)) {
  if (f === "src/lib/intake/log.ts") continue;
  read(f).split(/\r?\n/).forEach((l, i) => { if (/\bconsole\s*\.\s*(log|error|warn|info|debug|trace|dir)\s*\(/.test(l)) v.push(`${f}:${i + 1}: logs — the forms log only through src/lib/intake/log.ts (name and code, never content)`); });
}
const log = read("src/lib/intake/log.ts");
if (/\.message|\.stack|JSON\.stringify|body|text/.test(log.replace(/^\/\/.*$/gm, ""))) v.push("src/lib/intake/log.ts: may print an error's name and code only");

// 4. file and data go together; retention runs daily
const schema = read("prisma/schema.prisma");
const sf = schema.match(/model StoredFile \{[\s\S]*?\n\}/)?.[0] ?? "";
if (!/application\s+Application\?\s+@relation\(fields: \[applicationId\], references: \[id\], onDelete: Cascade\)/.test(sf)) v.push("prisma/schema.prisma: a CV must be deleted with its application (onDelete: Cascade)");
if (!/request\s+TalentRequest\?\s+@relation\(fields: \[requestId\], references: \[id\], onDelete: Cascade\)/.test(sf)) v.push("prisma/schema.prisma: a job-description file must be deleted with its request (onDelete: Cascade)");
if (!/await runRetention\(\)/.test(read("src/app/api/cron/radar/route.ts"))) v.push("src/app/api/cron/radar/route.ts: the daily cron must run runRetention()");
{
  // Vercel's own build machine rewrites vercel.json before the build runs (the crons are taken out), so there the
  // check can only be made by CI and the local full suite, which read the file as committed.
  let crons: { path?: string }[] | undefined;
  try { crons = (JSON.parse(read("vercel.json")) as { crons?: { path?: string }[] }).crons; } catch { crons = undefined; }
  const hasCron = (crons ?? []).some((c) => c.path === "/api/cron/radar");
  if (!hasCron && !(process.env.VERCEL === "1" && crons === undefined)) v.push("vercel.json: the daily cron is gone");
}

if (v.length) {
  console.error(`\n✗ PRIVATE FILES GATE FAILED — ${v.length} problem(s):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ PRIVATE FILES GATE: ${src.length} source files — stored CVs are read only by the signed-in admin download (no-store attachment), nothing is public, the forms do not log content, files go with their rows, retention runs daily.`);
