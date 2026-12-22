// RR-431/432/433/434 · every gate is proven RED once, then GREEN. RR-434 adds the anonymous card, import, new-board and text gates. RR-433 adds the changed radar-isolation rule, the text gate and the
// behaviour gates in tests/db/supply.test.mts (expired job, worker numbers below 25, Jobs worldwide fields, Hacker News). RR-432 adds the form gates: the two static gates (private files, form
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
  // RR-433
  "rr433-text": [TSX, join(ROOT, "scripts", "gates", "rr433-text-gate.mts")],
  "db:expired": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^expired:", "tests/db/supply.test.mts"],
  "db:workers-shown": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^workers-shown:", "tests/db/supply.test.mts"],
  "db:worldwide": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^worldwide:", "tests/db/supply.test.mts"],
  "db:hn": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^hn:", "tests/db/supply.test.mts"],
  // RR-434
  "rr434-text": [TSX, join(ROOT, "scripts", "gates", "rr434-text-gate.mts")],
  "unit:anon": ["--import", "tsx", "--test", "--test-reporter=tap", "tests/unit/anon-card.test.mts"],
  "unit:adapters": ["--import", "tsx", "--test", "--test-reporter=tap", "tests/unit/adapters.test.mts"],
  "db:import": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-concurrency=1", "--test-name-pattern=^import:", "tests/db/import.test.mts"],
  // RR-435
  "rr435-text": [TSX, join(ROOT, "scripts", "gates", "rr435-text-gate.mts")],
  "unit:fit": ["--import", "tsx", "--test", "--test-reporter=tap", "tests/unit/supply-fit.test.mts"],
  "unit:slots": ["--import", "tsx", "--test", "--test-reporter=tap", "tests/unit/supply-slots.test.mts"],
  "db:stale": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-concurrency=1", "--test-name-pattern=^stale:", "tests/db/stale.test.mts"],
  // RR-436
  "rr436-text": [TSX, join(ROOT, "scripts", "gates", "rr436-text-gate.mts")],
  "unit:rr436": ["--import", "tsx", "--test", "--test-reporter=tap", "tests/unit/rr436.test.mts"],
  "db:licence": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^RR-436 point 7", "tests/db/intake.test.mts"],
  contrast: [TSX, join(ROOT, "scripts", "proof", "contrast.mts")],
  // RR-436 fix: a «Zesty's client» job never carries the client's email or an outside link
  "unit:client": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-name-pattern=^client:", "tests/unit/job-publish.test.mts"],
  // password reset (22 Dec 2026)
  "unit:labels": ["--import", "tsx", "--test", "--test-reporter=tap", "tests/unit/labels.test.mts"], // 23 Dec 2026: labels for search engines
  "db:reset": ["--import", "tsx", "--test", "--test-reporter=tap", "--test-concurrency=1", "--test-name-pattern=^reset:", "tests/db/reset.test.mts"],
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
  // the labels search engines read (owner decision, 23 Dec 2026)
  { gate: "unit:labels", what: "a salary invented for a job that states none", expect: /baseSalary must not be invented/,
    file: "src/lib/labels.ts", mutate: (s) => swap(s, "...(pay ? { baseSalary: pay } : {}),", 'baseSalary: pay ?? { "@type": "MonetaryAmount", currency: "PKR", value: 100000 },') },
  { gate: "unit:labels", what: "the closing date dropped from the job labels", expect: /not ok \d+ - labels: a job carries its real posting and closing dates/,
    file: "src/lib/labels.ts", mutate: (s) => swap(s, "validThrough: ", "expires: ") },
  { gate: "unit:labels", what: "a client job printed as Zesty's own employer name", expect: /not ok \d+ - labels: a client is never named/,
    file: "src/lib/labels.ts", mutate: (s) => swap(s, 'name: "confidential"', "name: job.employer") },
  { gate: "unit:labels", what: "the job page no longer prints its label", expect: /not ok \d+ - labels: the Organization uses the site's own details/,
    file: "src/app/jobs/[id]/page.tsx", mutate: (s) => swap(s, "<Labels data={jobPostingLabels(job)} />", "") },
  { gate: "unit:labels", what: "job page titles too long again", expect: /not ok \d+ - titles: every job page title is 10 to 70 characters/,
    file: "src/lib/labels.ts", mutate: (s) => swap(s, "const MAX = 70;", "const MAX = 100;") },
  { gate: "unit:labels", what: "/live-job-market without a main heading", expect: /not ok \d+ - headings: \/live-job-market has one main heading/,
    file: "src/components/site/LiveMarket.tsx", mutate: (s) => swap(s, 'full ? "h1" : "h2"', '"h2"') },
  { gate: "isolation", what: "the public home page lists radar openings (prisma.opening)", expect: /src\/app\/page\.tsx:\d+ .*reads a radar\/worker\/admin table/,
    file: "src/app/page.tsx", mutate: (s) => swap(swap(s, 'import type { Metadata } from "next";', 'import type { Metadata } from "next";' + nl(s) + 'import { prisma } from "@/lib/prisma";'), "  const [{ jobs: all, source }, openJobs, ww, workers] = await Promise.all([", "  const leak = await prisma.opening.findMany({ take: 3 });" + nl(s) + "  void leak;" + nl(s) + "  const [{ jobs: all, source }, openJobs, ww, workers] = await Promise.all([") },
  { gate: "isolation", what: "the public home page imports the radar", expect: /reaches src\/lib\/radar\/.*must never read the radar/,
    file: "src/app/page.tsx", mutate: (s) => swap(s, 'import type { Metadata } from "next";', 'import type { Metadata } from "next";' + nl(s) + 'import "@/lib/radar/run";') },
  { gate: "isolation", what: "public-jobs.ts stops filtering on PUBLISHED (drafts would go public)", expect: /does not limit jobs to status PUBLISHED/,
    // RR-433: the same filter now appears in three queries; the count behind "X open jobs" is the one planted here
    file: "src/lib/public-jobs.ts", mutate: (s) => swap(s, 'prisma.job.count({ where: { status: "PUBLISHED", closingDate: { gte: startOfToday } } })', "prisma.job.count({ where: { closingDate: { gte: startOfToday } } })") },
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
  // ── RR-433 · point 1: the radar-isolation rule, changed deliberately — only the listed fields, through the one door ──
  { gate: "isolation", what: "Jobs worldwide selects the opening's description (summary)", expect: /public-worldwide\.ts: selects the opening field «summary»/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "select: { title: true, url: true,", "select: { title: true, summary: true, url: true,") },
  { gate: "isolation", what: "Jobs worldwide selects Saniha's note on a manual lead (sourceNote)", expect: /public-worldwide\.ts: selects the opening field «sourceNote»/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "select: { title: true, url: true,", "select: { title: true, sourceNote: true, url: true,") },
  { gate: "isolation", what: "Jobs worldwide selects the company's prospect status", expect: /public-worldwide\.ts: selects the company field «status»/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "company: { select: { name: true, country: true } }", "company: { select: { name: true, country: true, status: true } }") },
  { gate: "isolation", what: "Jobs worldwide reads every field (include)", expect: /public-worldwide\.ts: include reads every field/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "select: { title: true, url: true,", "include: { company: true }, select: { title: true, url: true,") },
  { gate: "isolation", what: "Jobs worldwide keeps closed openings", expect: /without closedAt: null/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, 'where: { source: "BOARD", closedAt: null, lastSeenAt:', 'where: { source: "BOARD", lastSeenAt:') },
  { gate: "isolation", what: "Jobs worldwide shows manual leads too", expect: /without source: "BOARD"/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, 'where: { source: "BOARD", closedAt: null, lastSeenAt:', 'where: { closedAt: null, lastSeenAt:') },
  { gate: "isolation", what: "a page is handed one more opening field", expect: /hands a page the field «remote»/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "export type PublicOpening = { title: string;", "export type PublicOpening = { remote: boolean; title: string;") },
  { gate: "isolation", what: "a public page reads the workers table", expect: /src\/app\/peek\/page\.tsx:\d+ .*reads a radar\/worker\/admin table/,
    plant: "src/app/peek/page.tsx", content: 'import { prisma } from "@/lib/prisma";\nexport default async function P() { const w = await prisma.worker.findMany(); return <pre>{JSON.stringify(w)}</pre>; }\n' },
  { gate: "isolation", what: "a public page imports the admin's worker list", expect: /reaches src\/lib\/supply\/workers\.ts: a public page must never reach the workers/,
    plant: "src/app/peek2/page.tsx", content: 'import { listWorkers } from "@/lib/supply/workers";\nexport default async function P() { return <pre>{(await listWorkers()).length}</pre>; }\n' },
  { gate: "isolation", what: "a public page reads an admin table (staff accounts)", expect: /src\/app\/peek3\/page\.tsx:\d+ .*reads a radar\/worker\/admin table/,
    plant: "src/app/peek3/page.tsx", content: 'import { prisma } from "@/lib/prisma";\nexport default async function P() { return <pre>{await prisma.adminUser.count()}</pre>; }\n' },
  { gate: "isolation", what: "the public worker numbers read rows instead of counts", expect: /public-stats\.ts: prisma\.worker\.findMany\(\) reads rows/,
    file: "src/lib/public-stats.ts", mutate: (s) => swap(s, "    ]);\n    const byCountry", "    ]);\n    await prisma.worker.findMany({ take: 1 });\n    const byCountry") },
  { gate: "isolation", what: "Jobs worldwide becomes indexable", expect: /jobs-worldwide\/page\.tsx: shows Jobs worldwide but is not noindex/,
    file: "src/app/jobs-worldwide/page.tsx", mutate: (s) => swap(s, "robots: { index: false, follow: true }", "robots: { index: true, follow: true }") },
  { gate: "isolation", what: "the sitemap lists Jobs worldwide", expect: /sitemap\.ts lists Jobs worldwide/,
    file: "src/app/sitemap.ts", mutate: (s) => swap(s, '"/apply", "/request-talent"', '"/apply", "/jobs-worldwide", "/request-talent"') },
  { gate: "db:worldwide", what: "Jobs worldwide keeps closed openings (behaviour)", expect: /not ok \d+ - worldwide: only open board openings/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, 'where: { source: "BOARD", closedAt: null, lastSeenAt:', 'where: { source: "BOARD", lastSeenAt:') },
  // ── point 2: an expired Zesty job leaves the public site ──
  { gate: "db:expired", what: "the home page's count keeps expired jobs", expect: /not ok \d+ - expired: a published Zesty job past its closing date/,
    file: "src/lib/public-jobs.ts", mutate: (s) => swap(s, 'return await prisma.job.count({ where: { status: "PUBLISHED", closingDate: { gte: startOfToday } } });', 'return await prisma.job.count({ where: { status: "PUBLISHED", closingDate: { gte: new Date(0) } } });') },
  { gate: "db:expired", what: "the sitemap keeps expired jobs", expect: /not ok \d+ - expired: a published Zesty job past its closing date/,
    file: "src/lib/public-jobs.ts", mutate: (s) => swap(s, 'return await prisma.job.findMany({ where: { status: "PUBLISHED", closingDate: { gte: startOfToday } }, select: { id: true, updatedAt: true }', 'return await prisma.job.findMany({ where: { status: "PUBLISHED", closingDate: { gte: new Date(0) } }, select: { id: true, updatedAt: true }') },
  // ── point 7: worker numbers hidden below 25, counts only ──
  { gate: "db:workers-shown", what: "worker numbers shown below 25", expect: /not ok \d+ - workers-shown: worker numbers stay hidden below 25/,
    file: "src/lib/public-stats.ts", mutate: (s) => swap(s, "if (total < MIN_WORKERS_SHOWN) return null;", "if (total < 1) return null;") },
  { gate: "db:workers-shown", what: "Hacker News posters counted as registered with us", expect: /not ok \d+ - workers-shown: worker numbers stay hidden below 25/,
    file: "src/lib/public-stats.ts", mutate: (s) => swap(s, 'where: { source: "MANUAL" }, ', "") },
  // ── point 4: Hacker News — no duplicates, nothing beyond the listed fields, removed stays removed, 30-day rule ──
  { gate: "db:hn", what: "the feed keeps the whole post (notes)", expect: /not ok \d+ - hn: a re-run adds no duplicates and re-reads nothing; only the listed fields are stored/,
    file: "src/lib/supply/hn.ts", mutate: (s) => swap(s, "        contactLink: p.link,", "        contactLink: p.link," + nl(s) + "        notes: item!.text!,") },
  { gate: "db:hn", what: "the feed keeps a field beyond the list (experience)", expect: /not ok \d+ - hn: a re-run adds no duplicates and re-reads nothing; only the listed fields are stored/,
    file: "src/lib/supply/hn.ts", mutate: (s) => swap(s, "        contactLink: p.link,", "        contactLink: p.link," + nl(s) + '        experience: "from post",') },
  { gate: "db:hn", what: "the feed forgets what it already read (re-reads, re-adds a removed person)", expect: /not ok \d+ - hn: a person who was removed is never added again/,
    file: "src/lib/supply/hn.ts", mutate: (s) => swap(s, "    if (seen.has(h)) { out.alreadyRead++; continue; }", "    if (seen.has(h) && false) { out.alreadyRead++; continue; }") },
  { gate: "db:hn", what: "an uncontacted Hacker News worker is kept past 30 days", expect: /not ok \d+ - hn: a Hacker News worker not contacted within 30 days is deleted/,
    file: "src/lib/intake/retention.ts", mutate: (s) => swap(s, "createdAt: { lte: new Date(now.getTime() - HN_UNCONTACTED_DAYS * 86_400_000) }", "createdAt: { lte: new Date(now.getTime() - 365 * 86_400_000) }") },
  { gate: "db:hn", what: "the 30-day rule deletes contacted workers too", expect: /not ok \d+ - hn: a Hacker News worker not contacted within 30 days is deleted/,
    file: "src/lib/intake/retention.ts", mutate: (s) => swap(s, 'where: { source: "HACKER_NEWS", status: "NEW", createdAt:', 'where: { source: "HACKER_NEWS", createdAt:') },
  // ── point 9: every new text matches the command word for word ──
  { gate: "rr433-text", what: "one word of the Jobs worldwide label changed", expect: /Jobs worldwide label/,
    file: "src/lib/supply/text.ts", mutate: (s) => swap(s, "The Zesty Solutions is not the recruiter for these jobs.", "The Zesty Solutions is not the agency for these jobs.") },
  { gate: "rr433-text", what: "the Hacker News first-contact text changed", expect: /toHnWorker text/,
    file: "src/lib/supply/text.ts", mutate: (s) => swap(s, "We never charge job seekers.", "We never charge candidates.") },
  { gate: "rr433-text", what: "the licence note changed", expect: /licence note/,
    file: "src/lib/supply/text.ts", mutate: (s) => swap(s, "(for example, SLBFE for Sri Lanka)", "(for example, the SLBFE)") },
  { gate: "rr433-text", what: "the privacy paragraph is missing from the notice", expect: /must come right after «What we collect»/,
    file: "src/lib/privacy-text.ts", mutate: (s) => swap(s, "**Public 'available for hire' posts.**", "**Public posts.**") },
  { gate: "rr433-text", what: "the Jobs worldwide page types its own label", expect: /does not print WORLDWIDE\.label/,
    file: "src/app/jobs-worldwide/page.tsx", mutate: (s) => swap(s, "{WORLDWIDE.label}</p>", "These jobs are posted by companies.</p>") },
  { gate: "admin-auth", what: "the Hacker News cron route without CRON_SECRET", expect: /src\/app\/api\/cron\/hn\/route\.ts: must refuse without CRON_SECRET/,
    file: "src/app/api/cron/hn/route.ts", mutate: (s) => swap(s, "  if (!safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: \"unauthorized\" }, { status: 401 });", "") },
  // ── RR-434 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  { gate: "unit:anon", what: "the anonymous card carries the name", expect: /not ok \d+ - the card is the owner.s text, filled from the record, with no name, contact or link/,
    file: "src/lib/supply/anon.ts", mutate: (s) => swap(s, "\"[Category]\": category,", "\"[Category]\": `${category} (${w.name})`,") },
  { gate: "unit:anon", what: "the anonymous card keeps contact-like skills (a link, an email, a phone number)", expect: /not ok \d+ - (the card is the owner|a skill that is the person)/,
    file: "src/lib/supply/anon.ts", mutate: (s) => swap(s, "if (!s || CONTACTISH.test(s)) continue;", "if (!s) continue;") },
  { gate: "unit:anon", what: "the card is offered for a Hacker News worker at new / contacted", expect: /not ok \d+ - NOT offered for a Hacker News worker at new or contacted/,
    file: "src/lib/supply/anon.ts", mutate: (s) => swap(s, "new Set([\"REPLIED\", \"SHORTLISTED\", \"PLACED\"])", "new Set([\"NEW\", \"CONTACTED\", \"REPLIED\", \"SHORTLISTED\", \"PLACED\"])") },
  { gate: "db:import", what: "the preview saves the rows", expect: /not ok \d+ - import: the preview saves nothing/,
    file: "src/lib/supply/import-db.ts", mutate: (s) => swap(s, "  return sortRows(drafts, await existingContacts());", "  const seen = await existingContacts();" + nl(s) + "  await saveImport(drafts);" + nl(s) + "  return sortRows(drafts, seen);") },
  { gate: "db:import", what: "import adds a duplicate by phone number", expect: /not ok \d+ - import: only new rows are saved/,
    file: "src/lib/supply/import.ts", mutate: (s) => swap(s, "if (p.length >= 7 && seenP.has(p)) return", "if (false && p.length >= 7 && seenP.has(p)) return") },
  { gate: "db:import", what: "import adds a duplicate by email", expect: /not ok \d+ - import: only new rows are saved/,
    file: "src/lib/supply/import.ts", mutate: (s) => swap(s, "if (e && seenE.has(e)) return", "if (false && e && seenE.has(e)) return") },
  { gate: "unit:adapters", what: "a Personio board that answers 404 reads as \"0 jobs\"", expect: /not ok \d+ - PERSONIO: 404 → broken/,
    file: "src/lib/radar/adapters-more.ts", mutate: (s) => swap(s, "    if (!r.ok) return r;" + nl(s) + "    if (!/<workzag-jobs", "    if (!r.ok) return { ok: true, jobs: [] };" + nl(s) + "    if (!/<workzag-jobs") },
  { gate: "unit:adapters", what: "a BambooHR answer without a job list (its home page) reads as \"0 jobs\"", expect: /not ok \d+ - (BAMBOOHR: HTTP 500|BambooHR: an unknown board)/,
    file: "src/lib/radar/adapters-more.ts", mutate: (s) => swap(s, "if (!Array.isArray(result)) return bad(\"the answer has no job list\");", "if (!Array.isArray(result)) return { ok: true, jobs: [] };") },
  { gate: "unit:adapters", what: "a failing Manatal / HireHive board reads as \"0 jobs\"", expect: /not ok \d+ - (MANATAL|HIREHIVE): (404 → broken|a timeout|HTTP 500|a network error)/,
    file: "src/lib/radar/adapters-more.ts", mutate: (s) => swap(s, "  const r = await getJson(first, o);" + nl(s) + "  if (!r.ok) return r;", "  const r = await getJson(first, o);" + nl(s) + "  if (!r.ok) return { ok: true, jobs: [] };") },
  { gate: "rr434-text", what: "one word of the anonymous card changed", expect: /anonymous card: /,
    file: "src/lib/supply/text-rr434.ts", mutate: (s) => swap(s, "are shared only after the candidate agrees.", "are shared after the candidate agrees.") },
  { gate: "rr434-text", what: "the import note changed", expect: /import note: /,
    file: "src/lib/supply/text-rr434.ts", mutate: (s) => swap(s, "(for example, candidates who sent you their CV)", "(e.g. candidates who sent you their CV)") },
  { gate: "rr434-text", what: "the referral line types its own copy", expect: /ReferralLine\.tsx: (does not print REFERRAL\.line|types an RR-434 text itself)/,
    file: "src/components/site/ReferralLine.tsx", mutate: (s) => swap(s, "<p style={{ margin: 0 }}>{REFERRAL.line}</p>", "<p style={{ margin: 0 }}>" + ["Know someone who is", " looking for work? Send them this link."].join("") + "</p>") },
  { gate: "isolation", what: "a public page imports the match score", expect: /reaches src\/lib\/supply\/score\.ts: a public page must never reach the workers/,
    plant: "src/app/peek4/page.tsx", content: "import { matchScore } from \"@/lib/supply/score\";\nexport default function P() { return <pre>{String(matchScore)}</pre>; }\n" },
  { gate: "isolation", what: "a public page imports the anonymous card", expect: /reaches src\/lib\/supply\/anon\.ts: a public page must never reach the workers/,
    plant: "src/app/peek5/page.tsx", content: "import { anonCard } from \"@/lib/supply/anon\";\nexport default function P() { return <pre>{String(anonCard)}</pre>; }\n" },
  { gate: "isolation", what: "a public page imports the import database code", expect: /reaches src\/lib\/supply\/import-db\.ts: a public page must never reach the workers/,
    plant: "src/app/peek6/page.tsx", content: "import { existingContacts } from \"@/lib/supply/import-db\";\nexport default async function P() { return <pre>{(await existingContacts()).emails.size}</pre>; }\n" },
  // ── RR-435 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // gate 1: the category summary's totals equal the sums of the country table
  { gate: "unit:slots", what: "the category summary counts a remote-open worker twice", expect: /not ok \d+ - summary: the category totals equal the sums of the country table/,
    file: "src/lib/supply/match.ts", mutate: (s) => swap(s, "r.workers += c.workers - c.alsoCounted;", "r.workers += c.workers;") },
  { gate: "unit:slots", what: "the category summary leaves out the jobs of unknown countries", expect: /not ok \d+ - summary: the category totals equal the sums of the country table/,
    file: "src/lib/supply/match.ts", mutate: (s) => swap(s, "r.jobs += c.openings;", "r.jobs += c.country === \"unknown\" ? 0 : c.openings;") },
  // gate 2: "Workers who fit" never counts a worker below 60
  { gate: "unit:fit", what: "Workers who fit counts workers from 50", expect: /not ok \d+ - fit: Workers who fit never counts a worker below 60/,
    file: "src/lib/supply/score.ts", mutate: (s) => swap(s, "byScore(workers, (w) => matchScore(w, d), FIT_MIN);", "byScore(workers, (w) => matchScore(w, d), 50);") },
  { gate: "unit:fit", what: "the fit threshold lowered to 50", expect: /not ok \d+ - fit: Workers who fit never counts a worker below 60/,
    file: "src/lib/supply/score.ts", mutate: (s) => swap(s, "export const FIT_MIN = 60;", "export const FIT_MIN = 50;") },
  // RR-435b (production, 6 Dec): the old "cannot be compared → 20" let every worker of a slot fit with nothing shared
  { gate: "unit:fit", what: "the old 20 points without a shared skill come back", expect: /not ok \d+ - fit: never without a shared skill/,
    file: "src/lib/supply/score.ts", mutate: (s) => swap(s, "  return 0; // RR-435b: no shared skill, no points", "  return 20; // RR-435b: no shared skill, no points") },
  { gate: "unit:fit", what: "the title's own words no longer count", expect: /not ok \d+ - fit: never without a shared skill/,
    file: "src/lib/supply/score.ts", mutate: (s) => swap(s, "own: ownWords(t),", "own: [] as string[],") },
  // gate 3: an opening missing from 2 full reads or unseen for 7 days is shown nowhere public
  { gate: "db:stale", what: "an opening needs 3 missed full reads to close", expect: /not ok \d+ - stale: an opening missing from 2 full reads in a row is closed/,
    file: "src/lib/radar/open.ts", mutate: (s) => swap(s, "export const MISSED_FULL_READS = 2;", "export const MISSED_FULL_READS = 3;") },
  { gate: "db:stale", what: "Jobs worldwide and the live numbers list openings unseen for 7 days", expect: /not ok \d+ - stale: an opening not seen for 7 days is shown nowhere/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "lastSeenAt: { gte: staleBefore(now) }, url:", "url:") },
  { gate: "isolation", what: "the public opening query without the 7-day rule", expect: /without lastSeenAt: \{ gte: staleBefore\(now\) \}/,
    file: "src/lib/public-worldwide.ts", mutate: (s) => swap(s, "lastSeenAt: { gte: staleBefore(now) }, url:", "url:") },
  { gate: "db:stale", what: "Supply & Demand counts openings unseen for 7 days", expect: /not ok \d+ - stale: an opening not seen for 7 days is shown nowhere/,
    file: "src/lib/supply/workers.ts", mutate: (s) => swap(s, "where: { ...openWhere(now), company: { active: true } }", "where: { closedAt: null, company: { active: true } }") },
  { gate: "db:stale", what: "the run no longer closes openings unseen for 7 days", expect: /not ok \d+ - stale: an opening not seen for 7 days is shown nowhere/,
    file: "src/lib/radar/run.ts", mutate: (s) => swap(s, "if (!opts.companyIds) staleClosed = await closeStale(new Date());", "") },
  // gate 4: the slot page's numbers equal its table's row
  { gate: "unit:slots", what: "the slot page forgets the Remote rule for workers", expect: /not ok \d+ - slot: the slot page.s numbers equal its country table row/,
    file: "src/lib/supply/match.ts", mutate: (s) => swap(s, "!!s.category && norm(s.category) === norm(category) && workerSlots(s).some((x) => norm(x.country) === norm(country));", "!!s.category && norm(s.category) === norm(category) && norm(slotCountry(s.country)) === norm(country);") },
  { gate: "unit:slots", what: "the slot page drops the jobs with no country", expect: /not ok \d+ - slot: the slot page.s numbers equal its country table row/,
    file: "src/lib/supply/match.ts", mutate: (s) => swap(s, "export const jobInSlot = (d: Pick<Demand, \"country\" | \"category\">, country: string, category: string) => norm(slotCountry(d.country)) === norm(country)", "export const jobInSlot = (d: Pick<Demand, \"country\" | \"category\">, country: string, category: string) => norm(d.country) === norm(country)") },
  // gate 5: every new text matches the command
  { gate: "rr435-text", what: "one status word changed", expect: /status words: /,
    file: "src/lib/supply/text-rr435.ts", mutate: (s) => swap(s, "balanced: \"Balanced\"", "balanced: \"In balance\"") },
  { gate: "rr435-text", what: "the slot page types its own heading line", expect: /slot\/page\.tsx: (does not print slotHeading\(|types an RR-435 text itself)/,
    file: "src/app/admin/supply-demand/slot/page.tsx", mutate: (s) => swap(s, "{slotHeading(country || \"unknown\", category || \"—\", v.jobs, v.workers)}", "{country} · {category}: {v.jobs}" + [" jobs available", " · "].join("") + "{v.workers} workers available") },
  { gate: "rr435-text", what: "the company button says only «Email»", expect: /slot\/page\.tsx: does not print emailLabel=\{SLOT\.emailCompany\}/,
    file: "src/app/admin/supply-demand/slot/page.tsx", mutate: (s) => swap(s, " emailLabel={SLOT.emailCompany} />", " />") },
  // ── RR-436 ── the command's texts word for word
  { gate: "rr436-text", what: "one word of the hero sub-line changed", expect: /hero sub-line: «sub-line "Top Talent, Zero Hassle — That's Zesty, really\."» is not in the command word for word/,
    file: "src/lib/rr436-text.ts", mutate: (s) => swap(s, 'subLine: "Top Talent, Zero Hassle — That\'s Zesty.",', 'subLine: "Top Talent, Zero Hassle — That\'s Zesty, really.",') },
  { gate: "rr436-text", what: "one word of a demo service line changed", expect: /service «HR Consulting»: .* is not in the demo wording/,
    file: "src/lib/rr436-text.ts", mutate: (s) => swap(s, "for maximum efficiency.", "for maximum impact.") },
  { gate: "rr436-text", what: "one word of the fake-job page (Content Pack §4) changed", expect: /fake-job point 1: «1\. \*\*You should not pay to apply\..* is not in Content Pack §4 word for word/,
    file: "src/lib/fake-job-text.ts", mutate: (s) => swap(s, "You should never pay to apply.", "You should not pay to apply.") },
  { gate: "rr436-text", what: "the footer types «Chat on WhatsApp» itself", expect: /SiteFooter\.tsx: (types an RR-436 text itself|does not print WHATSAPP\.button)/,
    file: "src/components/site/SiteFooter.tsx", mutate: (s) => swap(s, "{WHATSAPP.button}", "Chat on WhatsApp") },
  // a stat switched off never renders
  { gate: "rr436-text", what: "the home page reads STATS directly (a switched-off stat would render)", expect: /the stat strip must be read ONLY through visibleStats\(\)/,
    file: "src/app/page.tsx", mutate: (s) => swap(swap(s, "import { LICENCE, visibleStats } from \"@/lib/site-settings\";", "import { LICENCE, STATS } from \"@/lib/site-settings\";"), "const stats = visibleStats();", "const stats = STATS;") },
  { gate: "rr436-text", what: "«Reply within 48 hours» switched on without the owner", expect: /«Reply within 48 hours» and «\[N\] people placed» are OFF/,
    file: "src/lib/site-settings.ts", mutate: (s) => swap(s, 'label: "Reply within 48 hours", on: false', 'label: "Reply within 48 hours", on: true') },
  { gate: "unit:rr436", what: "visibleStats() returns every stat, switched off or not", expect: /not ok \d+ - stats: an item switched off never comes out of visibleStats\(\)/,
    file: "src/lib/site-settings.ts", mutate: (s) => swap(s, "return stats.filter((s) => s.on === true);", "return [...stats];") },
  // no "[" / demo placeholders / 100% on public texts
  { gate: "rr436-text", what: "a «[1 working day]» bracket back in the company form", expect: /a public text contains «\[»/,
    file: "src/lib/rr436-text.ts", mutate: (s) => swap(s, 'export const REPLY_SOON = "A recruiter will get back to you soon.";', 'export const REPLY_SOON = "A recruiter will get back to you within [1 working day].";') },
  { gate: "rr436-text", what: "the demo's «100% Commitment» added to the about points", expect: /a public text contains «100%»/,
    file: "src/lib/rr436-text.ts", mutate: (s) => swap(s, '{ title: "End-to-End Support", text: "From onboarding to retention." },', '{ title: "End-to-End Support", text: "From onboarding to retention." },' + nl(s) + '    { title: "Commitment", text: "' + ["100", "%"].join("") + ' Commitment" },') },
  // licence OFF
  { gate: "rr436-text", what: "the company form offers «On-site abroad» again (licence filter removed)", expect: /with the licence OFF the company form still offers «On-site abroad»/,
    file: "src/lib/forms-text.ts", mutate: (s) => swap(s, "return LICENCE.on ? all : all.filter((o) => o !== ABROAD_WORK_TYPE);", "return all;") },
  { gate: "db:licence", what: "the server accepts «On-site abroad» with the licence OFF", expect: /not ok \d+ - RR-436 point 7: with the licence OFF the company form refuses/,
    file: "src/lib/intake/submit.ts", mutate: (s) => swap(s, "  workType: oneOf(REQUEST.fields.workType.options),", "  workType: z.string().min(1),") },
  { gate: "unit:rr436", what: "the fake-job page keeps «Ours is …» with the licence OFF", expect: /not ok \d+ - licence OFF: «On-site abroad» is not offered; the fake-job page drops the licence sentence/,
    file: "src/lib/fake-job-text.ts", mutate: (s) => swap(s, "licence.on && licence.number", "true") },
  { gate: "rr436-text", what: "the footer prints the licence line whatever the switch", expect: /the licence number must print only when LICENCE\.on/,
    file: "src/components/site/SiteFooter.tsx", mutate: (s) => swap(s, "{LICENCE.on && LICENCE.number ?", "{LICENCE.number !== undefined ?") },
  // brand, contrast and the one motion moment
  { gate: "rr436-text", what: "globals.css drifts from the logo's magenta", expect: /--magenta is not #C717A2/,
    file: "src/app/globals.css", mutate: (s) => swap(s, ":root{--magenta:#C717A2;", ":root{--magenta:#D02AB0;") },
  { gate: "rr436-text", what: "the old green accent comes back on a public page", expect: /still uses the green accent #22C55E/,
    file: "src/app/globals.css", mutate: (s) => swap(s, ".livedot{width:9px;height:9px;border-radius:50%;background:var(--magenta)}", ".livedot{width:9px;height:9px;border-radius:50%;background:#22C55E}") },
  { gate: "rr436-text", what: "a fade-in on every section comes back", expect: /only the hero's page-load moment may animate/,
    file: "src/app/globals.css", mutate: (s) => swap(s, "@keyframes lineUp{", "@keyframes fadeUp{from{opacity:0}to{opacity:1}}.sec{animation:fadeUp .5s both}" + "@keyframes lineUp{") },
  { gate: "contrast", what: "the brand's muted text made too light", expect: /FAIL \d\.\d+:1  #A89BB2 on #FFFFFF/,
    file: "src/lib/brand.ts", mutate: (s) => swap(s, 'muted: "#5E5468"', 'muted: "#A89BB2"') },
  // the publish step for Saniha's 11 jobs asks the rule first, and no one-line write slips past
  { gate: "publish", what: "the RR-436 publish step saves before asking the publish rule", expect: /rr436-jobs\.mts: publishOne saves the job before the publish rule is asked and obeyed/,
    file: "scripts/owner/rr436-jobs.mts", mutate: (s) => swap(s, "  if (problem) return problem;" + nl(s), "  void problem;" + nl(s)) },
  { gate: "publish", what: "a one-line update with a where: writes PUBLISHED", expect: /src\/app\/api\/publish-one\/route\.ts:2: writes the job status PUBLISHED/,
    plant: "src/app/api/publish-one/route.ts", content: 'import { prisma } from "@/lib/prisma";\nexport async function POST() { await prisma.job.update({ where: { id: "x" }, data: { status: "PUBLISHED" } }); return Response.json({}); }\n' },
  { gate: "unit:rr436", what: "#11's pay dropped from the publish plan", expect: /not ok \d+ - publish plan: employers, pay only where stated/,
    file: "scripts/owner/rr436-jobs.mts", mutate: (s) => swap(s, "  if (pay) lines.push(`Pay: ${pay}`);" + nl(s), "") },
  { gate: "unit:rr436", what: "a job stays open 31 days", expect: /not ok \d+ - closing date = the publish day \+ 30 days/,
    file: "scripts/owner/rr436-jobs.mts", mutate: (s) => swap(s, "export const OPEN_DAYS = 30;", "export const OPEN_DAYS = 31;") },
  { gate: "unit:rr436", what: "the LinkedIn post is made on a day with no jobs", expect: /not ok \d+ - LinkedIn post: none on a day with no jobs/,
    file: "src/lib/linkedin-post.ts", mutate: (s) => swap(s, "  if (use.length === 0) return null;" + nl(s), "") },
  // the business phone only in site.ts
  { gate: "public-repo", what: "the business phone typed on a page instead of read from site.ts", expect: /src\/app\/contact\/page\.tsx:\d+: a phone number/,
    file: "src/app/contact/page.tsx", mutate: (s) => swap(s, "<span>{PHONE}</span>", "<span>" + ["+92", "301", "0048257"].join(" ") + "</span>") },
  // ── RR-436 fix (owner, 8 Dec 2026): a «Zesty's client» job may not contain an email address or an outside link ──
  { gate: "unit:client", what: "the client rule stops looking for outside links", expect: /not ok \d+ - client: an email, a website, a careers page or an lnkd\.in link in a client's job is refused/,
    file: "src/lib/job-publish.ts", mutate: (s) => swap(s, "const found = text.match(EMAIL)?.[0] ?? text.match(LINK)?.[0];", "const found = text.match(EMAIL)?.[0];") },
  { gate: "unit:client", what: "the client rule stops looking for email addresses", expect: /not ok \d+ - client: an email, a website, a careers page or an lnkd\.in link in a client's job is refused/,
    file: "src/lib/job-publish.ts", mutate: (s) => swap(s, "const found = text.match(EMAIL)?.[0] ?? text.match(LINK)?.[0];", "const found = text.match(LINK)?.[0];") },
  { gate: "unit:client", what: "the client rule reads the title only, not the job's text", expect: /not ok \d+ - client: an email, a website, a careers page or an lnkd\.in link in a client's job is refused/,
    file: "src/lib/job-publish.ts", mutate: (s) => swap(s, "const text = [job.title, job.location, job.description].filter(Boolean).join(\"\\n\");", "const text = [job.title].filter(Boolean).join(\"\\n\");") },
  { gate: "publish", what: "Publish no longer applies the client rule", expect: /publishProblem\(\) does not refuse a «Zesty's client» job with an email address or an outside link/,
    file: "src/lib/job-publish.ts", mutate: (s) => swap(s, "  const contact = clientContactProblem(job);" + nl(s) + "  if (contact) return contact;" + nl(s), "") },
  { gate: "publish", what: "admin Save stores a client job with the client's email", expect: /Save does not refuse a «Zesty's client» job with an email or an outside link before it saves/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, "  if (contact) back(`/admin/jobs/${id}`, contact);" + nl(s), "  void contact;" + nl(s)) },
  { gate: "publish", what: "the owner's publishOne hides the employer and text from the rule", expect: /rr436-jobs\.mts: publishOne does not give the publish rule the employer and the text/,
    file: "scripts/owner/rr436-jobs.mts", mutate: (s) => swap(s, "publishProblem({ title: plan.title, location, closingDate, employer: plan.employer, description: plan.description }, true, now)", "publishProblem({ title: plan.title, location, closingDate }, true, now)") },
  { gate: "publish", what: "the owner's fix script saves before asking the client rule", expect: /fix-rr436-client-jobs\.mts: the fix does not ask clientContactProblem\(\) and stop on its answer before it saves/,
    file: "scripts/owner/fix-rr436-client-jobs.mts", mutate: (s) => swap(s, "    if (after) { console.log(", "    if (false) { console.log(") },
  { gate: "unit:rr436", what: "the publish plan keeps the client's own how-to-apply (email, lnkd.in)", expect: /not ok \d+ - publish plan: employers, pay only where stated/,
    file: "scripts/owner/rr436-jobs.mts", mutate: (s) => swap(s, "`How to apply: ${client ? CLIENT_HOW_TO_APPLY : howToApplyOf(rows, r.n)}`", "`How to apply: ${howToApplyOf(rows, r.n)}`") },
  // ── Password reset (22 Dec 2026): the behaviour tests (tests/db/reset.test.mts) and the admin-auth gate's reset rules ──
  { gate: "db:reset", what: "a reset link can be used twice", expect: /not ok \d+ - reset: single use — a link works once/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(swap(s, "if (!r || r.usedAt || r.expiresAt <= now || r.user.disabledAt)", "if (!r || r.expiresAt <= now || r.user.disabledAt)"), "where: { id: r.id, usedAt: null, expiresAt: { gt: now } }", "where: { id: r.id, expiresAt: { gt: now } }") },
  { gate: "db:reset", what: "an expired reset link still works", expect: /not ok \d+ - reset: expiry — a link older than RESET_HOURS is refused/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(swap(s, "if (!r || r.usedAt || r.expiresAt <= now || r.user.disabledAt)", "if (!r || r.usedAt || r.user.disabledAt)"), "where: { id: r.id, usedAt: null, expiresAt: { gt: now } }", "where: { id: r.id, usedAt: null }") },
  { gate: "db:reset", what: "any well-formed token opens an open reset link", expect: /not ok \d+ - reset: wrong token — a random, a malformed or an empty token is refused/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "prisma.adminPasswordReset.findUnique({ where: { tokenHash: hashToken(token) }, select:", "prisma.adminPasswordReset.findFirst({ where: { usedAt: null }, select:") },
  { gate: "db:reset", what: "a reset leaves the person's old sessions signed in", expect: /not ok \d+ - reset: sessions revoked — all her sessions end/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "    await tx.adminSession.deleteMany({ where: { userId: r.userId } });" + nl(s), "") },
  { gate: "db:reset", what: "a reset leaves the lock and the failed-login counter", expect: /not ok \d+ - reset: sessions revoked — all her sessions end, the lock and counter clear/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "data: { passwordHash, failedLogins: 0, lockedUntil: null, resetRequestedAt: null }", "data: { passwordHash, resetRequestedAt: null }") },
  { gate: "db:reset", what: "a staff member can make a reset link", expect: /not ok \d+ - reset: non-admin cannot create/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, '  if (by.role !== "OWNER") return { ok: false, error: "Only the owner can make a reset link." };' + nl(s), "") },
  { gate: "db:reset", what: "the reset token is printed to the log", expect: /not ok \d+ - reset: no password or token ever logged/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "  const token = newToken();" + nl(s) + "  const expiresAt", "  const token = newToken();" + nl(s) + '  console.log("reset link made", token);' + nl(s) + "  const expiresAt") },
  { gate: "db:reset", what: "\"Forgot password?\" is no longer limited per IP (limit 50)", expect: /not ok \d+ - reset: forgot is rate-limited/,
    file: "src/lib/intake/rate-limit.ts", mutate: (s) => swap(s, "manage: 30, forgot: 5 }", "manage: 30, forgot: 50 }") },
  { gate: "db:reset", what: "\"Forgot password?\" flags the account on every request", expect: /not ok \d+ - reset: forgot without email set up — the account is flagged for the owner, at most once per 15 minutes/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "where: { id: u.id, disabledAt: null, OR: [{ resetRequestedAt: null }, { resetRequestedAt: { lt: since } }] },", "where: { id: u.id, disabledAt: null },") },
  { gate: "admin-auth", what: "any signed-in staff member can make a reset link (requireAdmin instead of requireOwner)", expect: /createResetAction\(\) must start with await requireOwner\(\)/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, "export async function createResetAction(formData: FormData) {" + nl(s) + "  const me = await requireOwner();", "export async function createResetAction(formData: FormData) {" + nl(s) + "  const me = await requireAdmin();") },
  { gate: "admin-auth", what: "the library stops checking the owner role", expect: /createReset\(\) must refuse anyone who is not the owner/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, 'if (by.role !== "OWNER") return { ok: false,', 'if (by.role === "NOBODY" as string) return { ok: false,') },
  { gate: "admin-auth", what: "the reset token is put in the Team page URL", expect: /createResetAction\(\) puts the reset token in a URL/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, '  revalidatePath("/admin/team");' + nl(s) + '  redirect("/admin/team");' + nl(s) + "}", '  revalidatePath("/admin/team");' + nl(s) + '  redirect(`/admin/team?reset=${r.ok ? r.token : ""}`);' + nl(s) + "}") },
  { gate: "admin-auth", what: "the reset token is stored in clear", expect: /a reset token must be stored only as hashToken\(token\)/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "data: { userId: u.id, tokenHash: hashToken(token), createdById: by.id, expiresAt }", "data: { userId: u.id, tokenHash: token, createdById: by.id, expiresAt }") },
  { gate: "admin-auth", what: "the reset link carries the token in the path (sent to the server, logged)", expect: /the reset link must carry the token after "#"/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "${RESET_PATH}#${token}", "${RESET_PATH}/${token}") },
  { gate: "admin-auth", what: "a reset stops ending the person's sessions", expect: /applyReset\(\) must end every session of the person/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "    await tx.adminSession.deleteMany({ where: { userId: r.userId } });" + nl(s), "") },
  { gate: "admin-auth", what: "\"Forgot password?\" is not rate-limited", expect: /requestPasswordReset\(\) must be rate-limited per IP/,
    file: "src/app/admin/_actions/public-auth.ts", mutate: (s) => swap(s, 'if (!(await overLimit("forgot", clientIp(await headers())))) await requestReset(email);', "await requestReset(email);") },
  { gate: "admin-auth", what: "\"Forgot password?\" answers differently when the account does not exist", expect: /requestPasswordReset\(\) must give one and the same reply/,
    file: "src/app/admin/_actions/public-auth.ts", mutate: (s) => swap(s, '  redirect("/admin/forgot?sent=1");', '  if (!email.includes("@")) redirect("/admin/forgot?none=1");' + nl(s) + '  redirect("/admin/forgot?sent=1");') },
  { gate: "admin-auth", what: "the sign-in code logs the typed password", expect: /public-auth\.ts: a log line names a token or a password/,
    file: "src/app/admin/_actions/public-auth.ts", mutate: (s) => swap(s, "  const fail = (why", "  console.log(email, password);" + nl(s) + "  const fail = (why") },
  { gate: "admin-auth", what: "Prisma logs every query (token and password hashes)", expect: /Prisma must not log queries/,
    file: "src/lib/prisma.ts", mutate: (s) => swap(s, 'log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],', 'log: ["query", "error"],') },
  { gate: "admin-auth", what: "the reset page is shut to a signed-out person (proxy)", expect: /\/admin\/reset and \/admin\/forgot must be open/,
    file: "src/proxy.ts", mutate: (s) => swap(s, ', "/admin/reset", "/admin/forgot"]', "]") },
  // ── Reset emails (owner rule change, 22 Dec 2026: reset emails only) ──
  { gate: "db:reset", what: "the emailed link is built on another site's address", expect: /not ok \d+ - reset: forgot email — the account's own address gets one working link on SITE_URL/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "return sendResetEmail(to, name, resetLink(SITE_URL, token), RESET_HOURS);", 'return sendResetEmail(to, name, resetLink("https://elsewhere.example", token), RESET_HOURS);') },
  { gate: "db:reset", what: "a disabled account still gets a reset email", expect: /not ok \d+ - reset: forgot email — an unknown, disabled or malformed address sends nothing/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(swap(s, "  if (!u || u.disabledAt) return;", "  if (!u) return;"), "where: { id: u.id, disabledAt: null, OR:", "where: { id: u.id, OR:") },
  { gate: "db:reset", what: "every request sends a mail (no per-account limit)", expect: /not ok \d+ - reset: forgot email — at most one mail per account per 15 minutes/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "  if (claimed.count !== 1 || !mailReady()) return;", "  if (!mailReady()) return;") },
  { gate: "db:reset", what: "the emailed link never expires (100 x RESET_HOURS)", expect: /not ok \d+ - reset: forgot email — expiry/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "expiresAt: new Date(now.getTime() + RESET_HOURS * 3_600_000) } }),", "expiresAt: new Date(now.getTime() + 100 * RESET_HOURS * 3_600_000) } }),") },
  { gate: "db:reset", what: "the emailed link is stored in clear", expect: /not ok \d+ - reset: forgot email — the account's own address gets one working link/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "data: { userId: u.id, tokenHash: hashToken(token), createdById: u.id,", "data: { userId: u.id, tokenHash: token, createdById: u.id,") },
  { gate: "db:reset", what: "a failed send logs the link", expect: /not ok \d+ - reset: email logs nothing secret/,
    file: "src/lib/auth/reset-mail.ts", mutate: (s) => swap(s, "if (!r.ok) console.error(`reset email not sent (HTTP ${r.status})`);", "if (!r.ok) console.error(`reset email not sent (HTTP ${r.status}) ${link}`);") },
  { gate: "db:reset", what: "the mail goes out even when Resend is not set up", expect: /not ok \d+ - reset: email not set up — nothing is sent/,
    file: "src/lib/auth/reset-mail.ts", mutate: (s) => swap(swap(s, "  if (!mailReady()) return false;", '  if (!mailReady() && to === "") return false;'), "  const t = testTransport ?? resend;", "  const t = testTransport ?? (async () => ({ ok: true, status: 200 }));") },
  { gate: "admin-auth", what: "the owner's Team reset no longer emails the member", expect: /createResetAction\(\) must also email the link to the person/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, "const emailed = await emailResetLink(r.email, r.name, r.token);", "const emailed = false;") },
  { gate: "admin-auth", what: "the emailed link is built from the request's Host header", expect: /emailResetLink\(\) must build the link on SITE_URL/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "return sendResetEmail(to, name, resetLink(SITE_URL, token), RESET_HOURS);", "return sendResetEmail(to, name, resetLink(`https://${process.env.REQUEST_HOST}`, token), RESET_HOURS);") },
  { gate: "admin-auth", what: "forgot makes a link before the per-account limit", expect: /requestReset\(\) must claim the per-account limit/,
    file: "src/lib/auth/reset.ts", mutate: (s) => swap(s, "  if (claimed.count !== 1 || !mailReady()) return;", "  if (!mailReady()) return;") },
  { gate: "public-repo", what: "another file sends email (a newsletter through Resend)", expect: /src\/lib\/newsletter\.ts: sends email — only src\/lib\/auth\/reset-mail\.ts may send mail/,
    plant: "src/lib/newsletter.ts", content: 'export const send = () => fetch("https://api.resend.com/emails", { method: "POST" });\n' },
  { gate: "public-repo", what: "the mail file grows a second kind of mail", expect: /reset-mail\.ts: exports .* — it may export only sendResetEmail/,
    file: "src/lib/auth/reset-mail.ts", mutate: (s) => s + nl(s) + "export async function sendWelcomeEmail(): Promise<void> {}" + nl(s) },
  { gate: "public-repo", what: "a page sends the reset mail itself (not through reset.ts)", expect: /src\/app\/admin\/team\/page\.tsx: uses the mail file/,
    file: "src/app/admin/team/page.tsx", mutate: (s) => swap(s, 'import { SITE_URL } from "@/lib/site";', 'import { SITE_URL } from "@/lib/site";' + nl(s) + 'import { sendResetEmail } from "@/lib/auth/reset-mail";') },
  { gate: "public-repo", what: "the mail file logs the address", expect: /reset-mail\.ts: a log line names the link, the address or the message/,
    file: "src/lib/auth/reset-mail.ts", mutate: (s) => swap(s, 'console.error("reset email not sent (network error)");', 'console.error("reset email not sent (network error)", to);') },
];

const lines = [`RR-431/432/433/434/435/436 gate sabotage · ${new Date().toISOString()}`];
let bad = 0;
// SABOTAGE_ONLY=<regex on the gate name> runs a subset while building (the full suite always runs every case)
const ONLY = process.env.SABOTAGE_ONLY ? new RegExp(process.env.SABOTAGE_ONLY) : null;
const RUN = ONLY ? CASES.filter((c) => ONLY.test(c.gate) || ONLY.test(c.what)) : CASES;
for (const c of RUN) {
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
lines.push(`${RUN.length - bad}/${RUN.length} planted failures RED for the right reason, then GREEN`);
writeFileSync(join(import.meta.dirname, "gate-sabotage-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exit(bad ? 1 : 0);
