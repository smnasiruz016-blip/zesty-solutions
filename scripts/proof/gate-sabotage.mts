// RR-431/432 · every gate is proven RED once, then GREEN. RR-432 adds the form gates: the two static gates (private files, form
// text) and the behaviour gates in tests/db/intake.test.mts (consent, retention, delete link), which need a local throwaway database
// (SABOTAGE_DATABASE_URL; without one those cases FAIL, they are never skipped).
// Each case plants one real failure, runs the gate,
// requires a RED exit FOR THAT REASON, restores the file byte for byte (sha256 checked) or deletes the planted file, and
// requires GREEN again.   npx tsx scripts/proof/gate-sabotage.mts   → scripts/proof/gate-sabotage-result.txt
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const TSX = join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const GATES = {
  "public-repo": [join(ROOT, "scripts", "gates", "public-repo-gate.mjs")],
  isolation: [TSX, join(ROOT, "scripts", "gates", "radar-isolation-gate.mts")],
  "admin-auth": [TSX, join(ROOT, "scripts", "gates", "admin-auth-gate.mts")],
  "private-files": [TSX, join(ROOT, "scripts", "gates", "private-files-gate.mts")],
  "form-text": [TSX, join(ROOT, "scripts", "gates", "form-text-gate.mts")],
  "db:consent": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^consent", "tests/db/intake.test.mts"],
  "db:retention": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^retention", "tests/db/intake.test.mts"],
  "publish": [TSX, join(ROOT, "scripts", "gates", "publish-gate.mts")],
  "unit:publish": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^publish", "tests/unit/job-publish.test.mts"],
  "db:delete-link": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^delete link", "tests/db/intake.test.mts"],
} as const;
const SAB_DB = process.env.SABOTAGE_DATABASE_URL ?? "";
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const run = (g: keyof typeof GATES) => {
  if (g.startsWith("db:") && !/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(SAB_DB)) return { code: -2, out: "no local SABOTAGE_DATABASE_URL" };
  const env = g.startsWith("db:") ? { ...process.env, DATABASE_URL: SAB_DB, DATABASE_URL_UNPOOLED: SAB_DB } : process.env;
  const r = spawnSync(process.execPath, [...GATES[g]], { cwd: ROOT, env, encoding: "utf8", windowsHide: true });
  // a db test that fails exits 1; node --test prints "not ok … <name>" and the assertion
  return { code: r.status === 1 || r.status === 0 ? r.status : r.status ?? -1, out: `${r.stdout}\n${r.stderr}` };
};
const swap = (s: string, a: string, b: string) => { if (s.split(a).length !== 2) throw new Error(`anchor not found exactly once: ${a.slice(0, 60)}`); return s.replace(a, b); };
const nl = (s: string) => (s.includes("\r\n") ? "\r\n" : "\n");

type Case = { gate: keyof typeof GATES; what: string; expect: RegExp } & ({ file: string; mutate: (s: string) => string } | { plant: string; content: string });
// built from parts so this file never carries the literal it plants
const FAKE_DB = ["postgresql://zesty", ":not-a-real-pass", "word@db.invalid.example/zesty"].join("");
const FAKE_MAIL = ["jane.doe", "@", "gmail.com"].join("");
const LI = ["https://www.", "linked", "in.com"].join("");
const CASES: Case[] = [
  { gate: "isolation", what: "the public home page lists radar openings (prisma.opening)", expect: /src\/app\/page\.tsx:\d+ .*reads a radar\/admin table/,
    file: "src/app/page.tsx", mutate: (s) => swap(swap(s, 'import { css } from "@/lib/css";', 'import { css } from "@/lib/css";' + nl(s) + 'import { prisma } from "@/lib/prisma";'), "  const { jobs: all, source } = await readPublicJobs();", "  const leak = await prisma.opening.findMany({ take: 3 });" + nl(s) + "  const { jobs: all, source } = leak.length ? await readPublicJobs() : await readPublicJobs();") },
  { gate: "isolation", what: "the public home page imports the radar", expect: /reaches src\/lib\/radar\/.*must never read the radar/,
    file: "src/app/page.tsx", mutate: (s) => swap(s, 'import { css } from "@/lib/css";', 'import { css } from "@/lib/css";' + nl(s) + 'import "@/lib/radar/run";') },
  { gate: "isolation", what: "public-jobs.ts stops filtering on PUBLISHED (drafts would go public)", expect: /does not limit jobs to status PUBLISHED/,
    file: "src/lib/public-jobs.ts", mutate: (s) => swap(s, 'where: { status: "PUBLISHED", closingDate: { gte: startOfToday } }', "where: { closingDate: { gte: startOfToday } }") },
  { gate: "admin-auth", what: "an admin page without requireAdmin() (Openings)", expect: /src\/app\/admin\/openings\/page\.tsx: an admin page without await requireAdmin\(\)/,
    file: "src/app/admin/openings/page.tsx", mutate: (s) => swap(s, "const me = await requireAdmin();", 'const me = { name: "anyone" };') },
  { gate: "admin-auth", what: "a server action without requireAdmin() (Fetch now)", expect: /action fetchNowAll\(\) does not call requireAdmin\(\)/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, "export async function fetchNowAll(formData: FormData) {" + nl(s) + "  await requireAdmin();", "export async function fetchNowAll(formData: FormData) {") },
  { gate: "admin-auth", what: "an admin API route without requireAdminApi()", expect: /src\/app\/api\/admin\/health\/route\.ts: an admin API route without requireAdminApi\(\)/,
    file: "src/app/api/admin/health/route.ts", mutate: (s) => swap(s, "const me = await requireAdminApi();", "const me = { id: \"anyone\" };") },
  { gate: "admin-auth", what: "a public sign-up page appears", expect: /src\/app\/admin\/signup\/page\.tsx: a sign-up page/,
    plant: "src/app/admin/signup/page.tsx", content: "export default function Signup() { return null; }\n" },
  { gate: "public-repo", what: "a database address with a password in a source file", expect: /src\/lib\/db-config\.ts:1: a database address with a password/,
    plant: "src/lib/db-config.ts", content: `export const DB = "${FAKE_DB}";\n` },
  { gate: "public-repo", what: "a CSV of contacts (a real-looking personal email) dropped in the repo", expect: /leads\/contacts\.csv: a data file/,
    plant: "leads/contacts.csv", content: `name,email\nJane Doe,${FAKE_MAIL}\n` },
  { gate: "public-repo", what: "a CV document added", expect: /docs\/candidate-cv\.pdf: a document/,
    plant: "docs/candidate-cv.pdf", content: "%PDF-1.4 fake\n" },
  // RR-431b: the two narrow exemptions (the agency's business email domain, the founder's profile link in site.ts) stay narrow
  { gate: "public-repo", what: "a LinkedIn jobs URL in the radar code (the profile-link exemption does not reach it)", expect: /src\/lib\/radar\/extra-source\.ts:1: a URL of a source the radar must not read/,
    plant: "src/lib/radar/extra-source.ts", content: `export const SOURCE = "${LI}/jobs/search?keywords=developer";\n` },
  { gate: "public-repo", what: "site.ts's LinkedIn link turned from a profile into a jobs page", expect: /src\/lib\/site\.ts:\d+: a URL of a source the radar must not read/,
    file: "src/lib/site.ts", mutate: (s) => swap(s, `${LI}/in/saniha-nadeem-157117186`, `${LI}/jobs/view/123456`) },
  { gate: "public-repo", what: "a personal email in place of the business mailbox", expect: /src\/lib\/site\.ts:\d+: an email address/,
    file: "src/lib/site.ts", mutate: (s) => swap(s, '"hiring@thezestysolutions.com"', `"${FAKE_MAIL}"`) },
  { gate: "public-repo", what: "an email-sending package added to package.json", expect: /«nodemailer» sends email/,
    file: "package.json", mutate: (s) => swap(s, '"bcryptjs": "^3.0.3",', '"bcryptjs": "^3.0.3",' + nl(s) + '    "nodemailer": "^6.9.0",') },
  // ── RR-432 · gate 1: a CV file is never reachable without admin sign-in ──
  { gate: "private-files", what: "the CV download stops checking the staff session", expect: /files\/\[id\]\/route\.ts: must check the staff session first/,
    file: "src/app/api/admin/files/[id]/route.ts", mutate: (s) => swap(s, "const me = await requireAdminApi();", 'const me = { id: "anyone" };') },
  { gate: "private-files", what: "a public route reads stored CV bytes", expect: /src\/app\/api\/intake\/peek\/route\.ts:2: reads stored file bytes/,
    plant: "src/app/api/intake/peek/route.ts", content: 'import { prisma } from "@/lib/prisma";\nexport async function GET() { return Response.json(await prisma.storedFile.findMany()); }\n' },
  { gate: "private-files", what: "a CV stops being deleted with its application (no ON DELETE CASCADE)", expect: /a CV must be deleted with its application/,
    file: "prisma/schema.prisma", mutate: (s) => swap(s, "application   Application?   @relation(fields: [applicationId], references: [id], onDelete: Cascade)", "application   Application?   @relation(fields: [applicationId], references: [id], onDelete: SetNull)") },
  { gate: "private-files", what: "the forms log a CV's text", expect: /src\/app\/api\/intake\/read\/route\.ts:\d+: logs/,
    file: "src/app/api/intake/read/route.ts", mutate: (s) => swap(s, "    const p = parseResumeText(text);", "    console.log(text);" + nl(s) + "    const p = parseResumeText(text);") },
  { gate: "admin-auth", what: "a public form route without the per-IP rate limit", expect: /intake\/apply\/route\.ts: a public form route that does not go through guarded\(\)/,
    file: "src/app/api/intake/apply/route.ts", mutate: (s) => swap(s, 'return guarded("apply", req, async () => {', "return (async () => {").replace("  });\n}", "  })();\n}") },
  // ── gate 2: retention deletes an expired application, both file and row ──
  { gate: "db:retention", what: "retention stops deleting expired applications", expect: /not ok \d+ - retention: an expired application is deleted with its CV/,
    file: "src/lib/intake/retention.ts", mutate: (s) => swap(s, "prisma.application.deleteMany({ where: { expiresAt: { lte: now } } })", "prisma.application.deleteMany({ where: { expiresAt: { lte: new Date(0) } } })") },
  // ── gate 3: the delete link removes everything ──
  { gate: "db:delete-link", what: "the delete link stops deleting (answers yes, deletes nothing)", expect: /not ok \d+ - delete link: the private secret deletes the application AND its CV/,
    file: "src/lib/intake/manage.ts", mutate: (s) => swap(s, "const r = await prisma.application.deleteMany({ where: { manageTokenHash: hashToken(token) } });", "const r = { count: await prisma.application.count({ where: { manageTokenHash: hashToken(token) } }) };") },
  // ── gate 4: a form without the required consent is refused ──
  { gate: "db:consent", what: "the server stops checking the candidate's required consent", expect: /not ok \d+ - consent: an application without the required consent is refused/,
    file: "src/lib/intake/submit.ts", mutate: (s) => swap(s, "  if (body.consentKeep !== true) return", "  if (false) return") },
  { gate: "db:consent", what: "the server stops checking the employer's required consent", expect: /not ok \d+ - consent: an employer request without the consent is refused/,
    file: "src/lib/intake/submit.ts", mutate: (s) => swap(s, "  if (body.consent !== true) return", "  if (false) return") },
  // ── gate 5: every form label matches the Content Pack ──
  { gate: "form-text", what: "one word of a candidate label changed", expect: /§2B fields \(label and choices, in order\)/,
    file: "src/lib/forms-text.ts", mutate: (s) => swap(s, 'fullName: { label: "Full name" }', 'fullName: { label: "Your full name" }') },
  { gate: "form-text", what: "the company form's button changed", expect: /§2A button/,
    file: "src/lib/forms-text.ts", mutate: (s) => swap(s, 'button: "Send request"', 'button: "Submit request"') },
  { gate: "form-text", what: "one word of the privacy notice changed", expect: /§3 privacy notice/,
    file: "src/lib/privacy-text.ts", mutate: (s) => swap(s, "- Applications: 6 months.", "- Applications: 9 months.") },
  { gate: "form-text", what: "a form types its own label instead of the Content Pack constant", expect: /ApplyForm\.tsx: the field «fullName» does not print its label/,
    file: "src/app/apply/ApplyForm.tsx", mutate: (s) => swap(s, "{F.fullName.label}", "Name") },
  // ── RR-432a · no job is public without a closing date ──
  { gate: "unit:publish", what: "the publish rule stops asking for a closing date", expect: /not ok \d+ - publish: a job without a closing date is refused/,
    file: "src/lib/job-publish.ts", mutate: (s) => swap(s, "  if (!job.closingDate || Number.isNaN(job.closingDate.getTime())) return \"Every public job needs a closing date: add one, then publish.\";\n", "") },
  { gate: "publish", what: "Publish saves without checking the publish rule", expect: /Publish does not ask publishProblem\(\) and stop on its answer/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, "  if (problem) back(`/admin/jobs/${id}`, problem);", "  void problem;") },
  { gate: "publish", what: "the owner's job loader publishes straight away", expect: /owner-loads\.mts:\d+: writes the job status PUBLISHED/,
    file: "scripts/owner/owner-loads.mts", mutate: (s) => swap(s, 'data: { status: "DRAFT",', 'data: { status: "PUBLISHED",') },
  { gate: "publish", what: "a public route publishes a job", expect: /src\/app\/api\/publish-now\/route\.ts:2: writes the job status PUBLISHED/,
    plant: "src/app/api/publish-now/route.ts", content: 'import { prisma } from "@/lib/prisma";\nexport async function POST() { await prisma.job.updateMany({ data: { status: "PUBLISHED" } }); return Response.json({}); }\n' },
];

const lines = [`RR-431/432 gate sabotage · ${new Date().toISOString()}`];
let bad = 0;
for (const c of CASES) {
  let red: { code: number; out: string };
  let restored = "";
  if ("file" in c) {
    const p = join(ROOT, c.file);
    const before = readFileSync(p);
    const h0 = sha(before);
    try { writeFileSync(p, c.mutate(before.toString("utf8"))); red = run(c.gate); } finally { writeFileSync(p, before); }
    if (sha(readFileSync(p)) !== h0) throw new Error(`${c.file} NOT restored byte for byte — stop`);
    restored = `restored (sha256 ${h0.slice(0, 12)}…)`;
  } else {
    const p = join(ROOT, c.plant);
    if (existsSync(p)) throw new Error(`${c.plant} already exists — stop`);
    const madeDir = !existsSync(dirname(p));
    try { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c.content); red = run(c.gate); } finally { rmSync(p, { force: true }); if (madeDir) rmSync(dirname(p), { recursive: true, force: true }); }
    if (existsSync(p)) throw new Error(`${c.plant} NOT removed — stop`);
    restored = "planted file removed";
  }
  const green = run(c.gate);
  const why = red.out.split("\n").find((l) => c.expect.test(l))?.trim() ?? "(expected reason not printed)";
  const ok = red.code === 1 && c.expect.test(red.out) && green.code === 0;
  if (!ok) bad++;
  lines.push(`${ok ? "PASS" : "FAIL"} [${c.gate}] ${c.what}`, `   RED exit ${red.code}: ${why.slice(0, 220)}`, `   ${restored} · GREEN exit ${green.code}`);
}
lines.push(`${CASES.length - bad}/${CASES.length} planted failures RED for the right reason, then GREEN`);
writeFileSync(join(import.meta.dirname, "gate-sabotage-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exit(bad ? 1 : 0);
